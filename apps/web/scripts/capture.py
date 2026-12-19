"""Re-shoot captures from the live sites: python3 scripts/capture.py [id ...]

Plates: 1440x900 at DPR 2, scaled to 1200x750 (<id>-1.webp, or <id>-<n> per FRAMES url).
Windows: 1280x800 at DPR 2, the live window's desktop width, scaled to 1200x750.
Phone: 390x844 at DPR 2, kept at 780x1688 (<id>-phone.webp).
Pages: whole pages for sites that cannot be framed, scrolled through in the
window instead (windows/<id>-page.webp at 1280 wide, <id>-page-phone.webp at 780).
Clock: a site whose look follows the time of day is shot at a set local hour.
Each file gets a .webp.json provenance note, as DESIGN.md asks.

.github/workflows/refresh-captures.yml runs it weekly and publishes the result
unseen, so a site that answers with an error or a blank page keeps its old
captures and fails the run, and a picture that looks the same is not rewritten.
"""
import io, json, re, sys
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

LIB = Path(__file__).resolve().parent.parent / 'src/lib'
SITES = {
    'fixtar': 'https://fixtar.pl',
    'pikastro': 'https://pikastro.eu',
    'wibroakustyka': 'https://wibroakustyka.ai',
    'tutitutu': 'https://tutitutu.pl',
    'intertech': 'https://intertechpoland.pl',
    'polaczenie': 'https://gabinet-polaczenie.pl',
    'kurcz': 'https://kurcz.pl',
    'arteterapia': 'https://arteterapia.zaur.app',
}
# Products shown in a live window: the capture stands in until the site loads.
WINDOWS = {
    'szkolyjogi': 'https://szkolyjogi.pl',
    'thebest': 'https://thebest.travel',
    'tanialociara': 'https://tanialociara.zaur.app',
    # Its home is now the A-Z of towns; a town's page is the product.
    'kino': 'https://kino.net.pl/tarnow',
    'kompi': 'https://kompi.pl',
    'festivals': 'https://festivals.zaur.app',
    'kruk': 'https://kruk.zaur.app',
    'mail-demo': 'https://demo.zaur.app',
    # The product is behind a sign-in; its open demo has a made-up person in it.
    'jobs': 'https://jobs-demo.zaur.app',
}
# Sites kept out of a live window (fixtar is a client's shop): whole-page captures.
PAGES = {'fixtar': 'https://fixtar.pl'}
# Look-inside frames, in the order plates.ts describes them.
FRAMES = {
    'szkolyjogi': ['https://szkolyjogi.pl/en/krakow/yoga-shala-krakow', 'https://szkolyjogi.pl/en/krakow/dzisiaj', 'https://szkolyjogi.pl/en/krakow'],
}
# Kino lights the next screening you can still catch, and shows nothing once the night's are over.
CLOCK = {'kino': 16}
CONSENT = re.compile(r'^\s*(akceptuj|zaakceptuj|zgadzam|accept|allow all|ok|rozumiem)', re.I)
CAP = 6000  # tallest page kept, in CSS px
HIDE = '::-webkit-scrollbar{display:none} html{scrollbar-width:none}'

def shoot(browser, url, w, h, full=False, hour=None):
    page = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2,
                            is_mobile=w < 500, has_touch=w < 500, bypass_csp=True)
    if hour is not None:
        page.clock.install(time=datetime.now().replace(hour=hour, minute=0, second=0, microsecond=0))
    res = page.goto(url, wait_until='load', timeout=60000)
    if not res or not res.ok:
        page.close()
        raise RuntimeError(f'{url} answered {res.status if res else "nothing"}')
    page.add_style_tag(content=HIDE)
    for b in page.get_by_role('button').all():
        try:
            if b.is_visible() and CONSENT.match(b.inner_text(timeout=500)):
                b.click(timeout=2000); break
        except Exception:
            pass
    page.wait_for_timeout(2500)
    if full:
        # Walk down so lazy images load, then come back up for sticky headers.
        for y in range(0, min(page.evaluate('document.body.scrollHeight'), CAP), h // 2):
            page.evaluate(f'scrollTo(0, {y})'); page.wait_for_timeout(250)
        page.evaluate('scrollTo(0, 0)'); page.wait_for_timeout(1000)
    png = page.screenshot(full_page=full)
    page.close()
    img = Image.open(io.BytesIO(png)).convert('RGB')
    # Nearly one flat colour: the page never drew.
    if ImageStat.Stat(img.convert('L')).stddev[0] < 4:
        raise RuntimeError(f'{url} came out blank at {w}x{h}')
    return img

def same(img, path):
    """Whether the capture on disk already looks like this one, compression noise aside."""
    if not path.exists():
        return False
    old = Image.open(path).convert('RGB')
    if old.size != img.size:
        return False
    small = (300, round(300 * img.height / img.width))
    diff = ImageChops.difference(old.resize(small, Image.BOX), img.resize(small, Image.BOX)).convert('L')
    return ImageStat.Stat(diff).mean[0] < 0.5

def save(img, name, note, dir='plates'):
    if same(img, LIB / dir / f'{name}.webp'):
        return print('same', f'{dir}/{name}')
    img.save(LIB / dir / f'{name}.webp', quality=82, method=6)
    (LIB / dir / f'{name}.webp.json').write_text(json.dumps(
        {'prompt': f'Live capture, not generated: {note}', 'createdAt': datetime.now(timezone.utc).isoformat()}, indent=2) + '\n')

def page_shot(img, w):
    img = img.crop((0, 0, img.width, min(img.height, CAP * 2)))
    return img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)

ids = sys.argv[1:] or [*SITES, *WINDOWS]
day = datetime.now().date().isoformat()
desk = lambda url, w, h, clock='': f'{url} screenshotted with Playwright Chromium at {w}x{h}, DPR 2, scrollbars hidden, consent banner dismissed, on {day}{clock}; scaled to 1200x750 webp.'

def capture(browser, id):
    """Shoot every picture of a site first, then save them, so a failure leaves them all as they were."""
    url = SITES.get(id) or WINDOWS[id]
    hour = CLOCK.get(id)
    clock = f', browser clock set to {hour}:00 that day' if hour is not None else ''
    out = []
    if id in WINDOWS:
        out.append((shoot(browser, url, 1280, 800, hour=hour).resize((1200, 750), Image.LANCZOS), id, desk(url, 1280, 800, clock), 'windows'))
    for n, u in enumerate(FRAMES.get(id) or ([url] if id in SITES else []), 1):
        out.append((shoot(browser, u, 1440, 900).resize((1200, 750), Image.LANCZOS), f'{id}-{n}', desk(u, 1440, 900)))
    out.append((shoot(browser, url, 390, 844, hour=hour), f'{id}-phone',
                f'{url} screenshotted with Playwright Chromium at a 390x844 phone viewport, DPR 2, scrollbars hidden, consent banner dismissed, on {day}{clock}; kept at 780x1688 webp.'))
    if id in PAGES:
        note = lambda w: f'{url} whole page screenshotted with Playwright Chromium at {w} wide, DPR 2, lazy images scrolled in, scrollbars hidden, consent banner dismissed, cut at {CAP}px tall, on {day}'
        out.append((page_shot(shoot(browser, url, 1280, 800, True), 1280), f'{id}-page', note(1280) + '; scaled to 1280 wide webp.', 'windows'))
        out.append((page_shot(shoot(browser, url, 390, 844, True), 780), f'{id}-page-phone', note(390) + '; kept at 780 wide webp.', 'windows'))
    for picture in out:
        save(*picture)

failed = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for id in ids:
        try:
            capture(browser, id)
            print('ok', id)
        except Exception as err:
            failed.append(id)
            print('FAILED', id, err, file=sys.stderr)
    browser.close()
if failed:
    sys.exit(f'kept the old captures of {", ".join(failed)}')
