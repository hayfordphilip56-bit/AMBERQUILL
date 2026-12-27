import { defineConfig } from "vite";

// Every build gets its own version stamp. The site checks /version.json now and then,
// and when it no longer matches the stamp it was loaded with, it offers an "Update" button.
const BUILD_ID = process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now());

function versionFile() {
    return {
        name: "amberquill-version-file",
        apply: "build",
        generateBundle() {
            this.emitFile({
                type: "asset",
                fileName: "version.json",
                source: JSON.stringify({ version: BUILD_ID })
            });
        }
    };
}

// The owner dashboard gets its own page, /owner (owner.html), a copy of the shop's page that names its
// own app ("AQ Owner", opening on the dashboard). Phones read these settings straight from the page when
// it's saved to the home screen, so the saved icon can't end up opening the shop.
function ownerPage() {
    return {
        name: "amberquill-owner-page",
        apply: "build",
        generateBundle: {
            order: "post",
            handler(_, bundle) {
                const index = bundle["index.html"];
                if (!index) throw new Error("index.html missing from the build");
                const html = String(index.source);
                const owner = html
                    .replace('<link rel="manifest" href="/manifest.webmanifest">', '<link rel="manifest" href="/owner.webmanifest">')
                    .replace('<meta name="apple-mobile-web-app-title" content="Amberquill">', '<meta name="apple-mobile-web-app-title" content="AQ Owner">')
                    .replace('<meta name="application-name" content="Amberquill">', '<meta name="application-name" content="AQ Owner">')
                    .replace(/<title>[^<]*<\/title>/, "<title>AQ Owner · AMBERQUILL dashboard</title>")
                    .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
                if (!owner.includes("/owner.webmanifest") || !owner.includes('content="AQ Owner"')) throw new Error("couldn't make owner.html");
                this.emitFile({ type: "asset", fileName: "owner.html", source: owner });
            }
        }
    };
}

export default defineConfig(({ command }) => ({
    define: {
        // "dev" while working locally, so the update check stays quiet there.
        __BUILD_ID__: JSON.stringify(command === "build" ? BUILD_ID : "dev")
    },
    plugins: [versionFile(), ownerPage()]
}));
