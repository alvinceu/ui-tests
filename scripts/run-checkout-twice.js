const { spawnSync } = require('node:child_process');
const { existsSync, mkdirSync, mkdtempSync } = require('node:fs');
const { join } = require('node:path');

const projectRoot = join(__dirname, '..');
const playwrightCli = require.resolve('@playwright/test/cli');

function runTests(runNumber, sessionDirectory) {
    const runDirectory = join(sessionDirectory, `run-${runNumber}`);
    const htmlDirectory = join(runDirectory, 'html');
    const reportFile = join(htmlDirectory, 'index.html');

    console.log(`\nRun ${runNumber} of 2`);
    const { status, error, signal } = spawnSync(process.execPath, [
        playwrightCli, 'test', '--output', join(runDirectory, 'artifacts'),
    ], {
        cwd: projectRoot,
        env: { ...process.env, PLAYWRIGHT_HTML_OUTPUT_DIR: htmlDirectory },
        stdio: 'inherit',
    });

    if (error) {
        console.error(`Could not start Playwright (${error.message})`);
        return false;
    }

    if (signal) {
        console.error(`Playwright was terminated by signal ${signal}`);
    }

    if (!existsSync(reportFile)) {
        console.error(`HTML report for run ${runNumber} is missing`);
        return false;
    }

    console.log(`Report saved to ${reportFile}`);
    return status === 0;
}

const reportsRoot = join(projectRoot, 'test-reports');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
mkdirSync(reportsRoot, { recursive: true });
const sessionDirectory = mkdtempSync(join(reportsRoot, `${timestamp}-`));

const firstRunPassed = runTests(1, sessionDirectory);
const secondRunPassed = runTests(2, sessionDirectory);
process.exitCode = firstRunPassed && secondRunPassed ? 0 : 1;
