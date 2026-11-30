from pathlib import Path
import shutil
import time

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

opts = Options()
opts.add_argument("--headless=new")
opts.add_argument("--window-size=1280,1400")
opts.add_argument("--hide-scrollbars")
opts.add_argument("--force-device-scale-factor=1.25")
driver = webdriver.Chrome(options=opts)
driver.get("https://l00plegend.github.io/facadec/")
time.sleep(1.2)
try:
    driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
except Exception:
    pass
time.sleep(0.8)
driver.execute_script(
    """
  const proof = document.querySelector('.proof');
  if (proof) proof.style.display = 'none';
  const demo = document.querySelector('.demo');
  if (demo) demo.style.display = 'none';
  const get = document.querySelector('.get');
  if (get) get.style.display = 'none';
  const foot = document.querySelector('.foot');
  if (foot) foot.style.display = 'none';
  const prose = document.querySelector('.prose');
  if (prose) prose.style.display = 'none';
"""
)
time.sleep(0.3)
listing = driver.find_element(By.CSS_SELECTOR, ".listing")
bottom = listing.location["y"] + listing.size["height"] + 24
driver.set_window_size(1280, max(900, int(bottom + 80)))
time.sleep(0.2)
tmp = ROOT / "assets" / "_playground_raw.png"
driver.save_screenshot(str(tmp))
driver.quit()

out = ROOT / "assets" / "playground.jpg"
Image.open(tmp).convert("RGB").save(out, quality=85, optimize=True)
tmp.unlink(missing_ok=True)
(ROOT / "web" / "public").mkdir(parents=True, exist_ok=True)
shutil.copy(out, ROOT / "web" / "public" / "playground.jpg")
print("saved", out, out.stat().st_size)
