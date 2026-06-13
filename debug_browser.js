import puppeteer from 'puppeteer';
import fs from 'node:fs';

const browserCandidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

async function run() {
    console.log("Launching browser...");
    const executablePath = browserCandidates.find(candidate => fs.existsSync(candidate));
    const browser = await puppeteer.launch({
        headless: 'new',
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    });
    const page = await browser.newPage();

    page.on('console', msg => {
        console.log(`BROWSER CONSOLE [${msg.type()}]:`, msg.text());
    });

    page.on('pageerror', err => {
        console.error('BROWSER PAGE ERROR:', err);
    });

    console.log("Navigating to http://localhost:5173/ ...");
    try {
        await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 5000 });
    } catch (e) {
        console.log("Navigation finished or timed out. Checking for page errors...");
    }

    console.log("Closing browser...");
    await browser.close();
}

run().catch(err => {
    console.error("Puppeteer test failed:", err);
});
