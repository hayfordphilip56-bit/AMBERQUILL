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

export default defineConfig(({ command }) => ({
    define: {
        // "dev" while working locally, so the update check stays quiet there.
        __BUILD_ID__: JSON.stringify(command === "build" ? BUILD_ID : "dev")
    },
    plugins: [versionFile()]
}));
