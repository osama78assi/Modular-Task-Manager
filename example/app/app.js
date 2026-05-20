import express from "express";
import routes from "../report-module/routes.js";
import cors from "cors";

const app = express();

app.use(cors({ origin: (origin, callback) => {
    callback(null, true);
}, }));

app.use(express.json());

app.use("/reports", routes);

app.use("/*app", (req, res) => {
    console.log("Page Not Found");

    res.status(404).json({
        success: false,
        message: "Resource isn't found"
    })
})
export default app;
