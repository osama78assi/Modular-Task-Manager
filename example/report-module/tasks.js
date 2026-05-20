import Task from "../../src/task.js";
import TaskRegistry from "../../src/taskRegistry.js";
import fs from "fs/promises";
import timers from "timers/promises";
import getRandomInt from "../../utility/random.js";

// Create a registry for your entire module
const registry = new TaskRegistry(import.meta.url);

registry.register(
    new Task({
        title: "Report:Create",
        main: async (payload) => {
            // This payload will hold data from who ever call it
            // For example
            const { reportName } = payload;

            // Run the expensive task
            // Seconds, nanoseconds
            const start = process.hrtime();

            // Expensive logic
            for (let i = 0; i < 1e8; i++) {}

            // Sleep for random seconds
            const seconds = getRandomInt(1, 5) * 1000;
            await timers.setTimeout(seconds)

            // Measure from that time
            const end = process.hrtime(start);
            // Check if the logs folder exists
            try {
                const dir = await fs.opendir("./logs");
                for await (const dirent of dir) console.log(dirent.name);
            } catch (err) {
                console.error("Logs not exists, attempt to create it...");
                await fs.mkdir("./logs");
            }

            // Write to a file
            await fs.appendFile(
                "./logs/report.log",
                `[${reportName}]\n\nWriting from report service. Task Took ${end[0]}s and to be precise it took ${end[1]}ns\n----------------------------\n`,
            );
        },
        onSuccess() {
            console.log("Success");
        },
        onFailure() {
            console.error("Error");
        },
    }),
);

// Export the registery
export default registry;
