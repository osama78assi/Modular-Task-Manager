import workerPool from "../../src/workerPool.js";
import { join } from "path";

async function main(params) {
    try {
        const { getDirPath } = await import("../../utility/nav.js");
        const __dirname = getDirPath(import.meta.url);

        // Get the app
        const { default: app } = await import("./app.js");

        app.listen(7000, "127.0.0.1", () => {
            console.log("Server run at Port 7000 ...");
        });

        // Initialize the worker pool with the worker script path
        const workerScriptPath = join(__dirname, "../../src/workersMain.js");
        workerPool.init(workerScriptPath);
    } catch (err) {
        console.error(err);
    }
}

main();
