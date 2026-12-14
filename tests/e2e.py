"""End-to-end journey test against a local static server.
Run: uv run --with playwright python tests/e2e.py [base_url]
Uses the locally cached Chromium; no browser download.
"""
import glob, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
exe = sorted(glob.glob("/home/hatch/.cache/ms-playwright/chromium-*/chrome-linux64/chrome"))[-1]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox","--no-proxy-server"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE)
    assert "Decide who you want to become" in page.content()
    page.wait_for_timeout(1100)
    page.screenshot(path="/tmp/selfpath-home.png")

    # Stage 1: answer first questions, navigate back and forth without losing data
    page.click("text=Begin →")
    img = page.get_attribute(".qphoto img", "alt")
    assert img and "telescope" in img.lower(), f"question photo alt: {img}"
    assert "sector ranking" in page.content(), "essence/scope caption missing"
    page.wait_for_timeout(700)
    page.screenshot(path="/tmp/selfpath-question.png")
    page.click("text=Machines that move in the physical world")
    page.click("text=How machines learn and reason")
    page.click("text=Next question")
    page.fill("#qtext", "Why do robots fail outside the lab?")
    page.click("[data-act='qprev']")
    assert "Machines that move" in page.content()
    page.click("text=Next question")
    assert page.input_value("#qtext") == "Why do robots fail outside the lab?", "back-nav lost data"

    # Demo path: full journey through all 12 stages
    page.click("[data-act='home']")
    page.click("text=See a worked example")
    assert "Three candidate industries" in page.content()
    assert "Robotics" in page.content()
    for stage, marker in [
        (4, "ecosystem, around you"), (5, "Who do you want to become in three years"),
        (6, "Reason backward from the person"), (7, "Engineer the circumstances"),
        (8, "Enter the industry"), (9, "Learning, derived from necessity"),
        (10, "Four nested plans"), (11, "Stress test"), (12, "My SelfPath — Engineering My Future Self"),
    ]:
        page.evaluate(f"document.querySelector(\"[data-stage='{stage}']\").click()")
        page.wait_for_timeout(150)
        assert marker in page.content(), f"stage {stage} missing {marker!r}"
        if stage in (4, 6, 7, 12):
            page.wait_for_timeout(800)
            page.screenshot(path=f"/tmp/selfpath-stage{stage}.png", full_page=True)

    # Circumstance commitment + operating system log
    page.evaluate("document.querySelector(\"[data-stage='7']\").click()")
    page.click("[data-commit] >> nth=0")
    page.click("text=Operating system")
    assert "Learn → Build" in page.content()
    assert "Identity votes" in page.content()
    page.check("[data-vote='0']")
    page.wait_for_timeout(200)
    assert "total votes" in page.content()
    page.fill("#log-text", "Reproduced LeRobot policy; success rate measured over 100 trials")
    page.click("text=Log it")
    assert "success rate measured" in page.content()

    # Persistence across reload (returning student)
    page.reload(); page.wait_for_timeout(200)
    assert "success rate measured" in page.content(), "log did not persist"

    # Mobile viewport + PDF document generation (print area populated)
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("document.querySelector('[data-act=\"home\"]').click()")
    page.wait_for_timeout(200)
    page.wait_for_timeout(900)
    page.screenshot(path="/tmp/selfpath-mobile.png")
    page.evaluate("document.querySelector('[data-act=\"journey\"]').click()")
    page.evaluate("document.querySelector(\"[data-stage='12']\").click()")
    # Intercept print instead of opening dialog
    page.evaluate("window.print = () => { window.__printed = true; }")
    page.click("text=Download full PDF")
    page.wait_for_timeout(300)
    printed = page.evaluate("window.__printed === true")
    doc = page.evaluate("document.querySelector('#print-area').innerText")
    assert printed, "print not triggered"
    # Local mentor panel renders with model picker + size warning, WITHOUT downloading
    assert "Local mentor" in page.content()
    assert "SmolLM2 360M" in page.content()
    assert "Download starts only when you click load" in page.content()
    for section in ["Executive summary", "Circumstance engineering strategy",
                    "First 30-day action plan", "Personal commitment statement", "Sources and references"]:
        assert section in doc, f"PDF missing {section}"
    assert "robotics" in doc.lower()

    assert not errors, f"JS errors: {errors}"
    browser.close()
print("E2E OK: home, stage1 back-nav, demo 12 stages, commitment, OS log, persistence, mobile, PDF doc")


