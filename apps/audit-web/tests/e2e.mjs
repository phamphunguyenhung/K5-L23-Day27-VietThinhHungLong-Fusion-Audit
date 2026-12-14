import { chromium } from "playwright";

const BASE_URL = process.env.E2E_URL || "https://day27-fusion-audit.pages.dev";

async function run() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });

  console.log(`Testing ${BASE_URL} ...`);
  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  // 1. Overview checks
  await page.getByText("Workspace Kiểm Định Nhóm VietThinhHungLong").waitFor();
  await page.getByText("Bắt đầu nhiệm vụ của tôi").click();

  // 2. Tasks & Member Auth
  await page.getByText("Nhiệm vụ của tôi & Phân công 5 thành viên").waitFor();
  await page.selectOption('select[aria-label="Chọn thành viên"]', "P2");
  await page.fill('input[placeholder="4 số cuối MSSV"]', "4040");
  await page.getByRole("button", { name: "Xác nhận phiên" }).click();
  await page.getByText("Đã xác thực Bùi Văn Thịnh (P2).").waitFor();

  // Refresh persistence check
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("P2").first().waitFor();

  // 3. Audit Queue screen
  await page.getByRole("button", { name: "Kiểm tra lỗi" }).click();
  await page.getByText("Hàng đợi cờ").waitFor();
  await page.getByText("Chỉ số & Biểu mẫu xác nhận").waitFor();

  // 4. Analytics screen
  await page.getByRole("button", { name: "Phân tích Fusion" }).click();
  await page.getByText("Residual trung vị theo frame").waitFor();

  // 5. Guide screen (7 fault types)
  await page.getByRole("button", { name: "Hướng dẫn 7 lỗi" }).click();
  await page.getByText("1. Calibration step").waitFor();
  await page.getByText("7. Ghost cuboid (box ma)").waitFor();

  // 6. Submission screen
  await page.getByRole("button", { name: "Hồ sơ nộp bài" }).click();
  await page.getByText("Hồ sơ nộp bài & Xuất CSV chuẩn labkit").waitFor();
  await page.getByRole("button", { name: "flags_01.csv" }).waitFor();

  // 7. Mobile viewport overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) {
    throw new Error("Mobile horizontal overflow detected at 375px");
  }

  // 8. Secret leak check in loaded scripts
  const bodyHtml = await page.content();
  if (/gho_|CLOUDFLARE_API|3247|4040/.test(bodyHtml)) {
    throw new Error("Potential secret/passcode leaked in HTML");
  }

  if (errors.length > 0) {
    throw new Error(`Browser errors:\n${errors.join("\n")}`);
  }

  console.log("Playwright E2E: ALL CHECKS PASSED");
  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
