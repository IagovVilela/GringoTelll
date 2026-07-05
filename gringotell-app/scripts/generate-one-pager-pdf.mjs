import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const docsDir = join(__dirname, "../docs");

const variants = [
  {
    html: join(docsDir, "investor-one-pager.html"),
    pdf: join(docsDir, "GringoTell-Investor-One-Pager-PT.pdf"),
    label: "PT",
  },
  {
    html: join(docsDir, "investor-one-pager-en.html"),
    pdf: join(docsDir, "GringoTell-Investor-One-Pager-EN.pdf"),
    label: "EN",
  },
];

const puppeteerModule = await import("puppeteer").catch(() => null);

if (!puppeteerModule) {
  const { execSync } = await import("child_process");
  execSync("npm install --no-save puppeteer", {
    cwd: join(__dirname, ".."),
    stdio: "inherit",
  });
}

const puppeteer = (await import("puppeteer")).default;
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});

for (const { html: htmlPath, pdf: pdfPath, label } of variants) {
  const html = readFileSync(htmlPath, "utf8");
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "networkidle0" });
  await page.pdf({
    path: pdfPath,
    format: "A4",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  await page.close();
  console.log(`[${label}] PDF gerado: ${pdfPath}`);
}

await browser.close();
