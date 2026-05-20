import services from "./services.js";

class Controllers {
    /**
     *
     * @param {import('express').Request} req
     * @param {import('express').Response} res
     * @param {import('express').NextFunction} next
     */
    async createReport(req, res, next) {
        const reportName = req?.body?.name || "Anonymous Report";

        await services.createReport(reportName);

        return res.status(200).json({
            success: true,
            message: "Report creation scheduled successfully...",
        });
    }
}

export default new Controllers();
