"""Chromium validation helpers. Software WebGL measurements are explicitly labelled."""
from contextlib import contextmanager
import os,json,shutil,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
@contextmanager
def chromium():
    with sync_playwright() as pw:
        path=os.environ.get('CHROMIUM',shutil.which('chromium'))
        if path=='playwright':path=None
        flags=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader',
          '--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update',
          '--disable-features=Translate,MediaRouter,OptimizationHints']
        if not os.environ.get('HARDWARE'):flags+=['--use-angle=swiftshader','--use-gl=angle']
        browser=pw.chromium.launch(executable_path=path,headless=True,args=flags)
        print('Chromium',browser.version,flush=True)
        try:yield browser
        finally:browser.close()
def monitor(page,verbose=True):
    errors=[]
    def message(m):
        if m.type=='error':errors.append(m.text)
        if verbose:print(m.type,m.text[:1305],flush=True)
    page.on('console',message)
    page.on('pageerror',lambda e: (errors.append(str(e)),print('Page error',e,flush=True)))
    return errors
def wait(page,timeout=120000):
    page.wait_for_function('document.documentElement.dataset.loaded',timeout=timeout)
    if page.evaluate("document.documentElement.dataset.loaded==='error'"):raise RuntimeError(page.evaluate('window.failure'))
def openLab(browser,query='',width=1280,height=720):
    page=browser.new_page(viewport=dict(width=width,height=height),device_scale_factor=1)
    errors=monitor(page)
    page.goto('http://127.0.0.1:4183/?'+query,wait_until='domcontentloaded',timeout=90000)
    wait(page,int(os.environ.get('PLAY_TIMEOUT','480000')))
    return page,errors
if __name__=='__main__':
    with chromium() as browser:
        page,errors=openLab(browser,sys.argv[1] if len(sys.argv)>1 else '')
        page.screenshot(path=str(ROOT/'work/light-test-gl.png'),timeout=120000)
        assert not errors,errors
