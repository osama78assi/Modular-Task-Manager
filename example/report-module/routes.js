import { Router } from "express";
import controllers from "./controllers.js";

const routes = Router();

routes.post("/", controllers.createReport);

export default routes;