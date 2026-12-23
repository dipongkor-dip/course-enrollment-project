import express, { Router } from "express";
import authRoutes from "../modules/auth/auth.routes";
import courseRoutes from "../modules/course/course.routes";

const router: Router = express.Router();

const moduleRoutes = [
  { path: "/auth", route: authRoutes },
  { path: "/courses", route: courseRoutes },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
