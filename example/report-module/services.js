import reportTaskRegistery from "./tasks.js";

class ReportServices {
    async createReport(name) {
        // Dispatch — fire-and-forget, the worker handles the rest
        reportTaskRegistery.dispatch("Report:Create", {
            reportName: name
        });

        return true;
    }
}

export default new ReportServices();
