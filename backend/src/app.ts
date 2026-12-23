import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import router from "./app/routes";

const app: Application = express();

app.use(express.json());

app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send(
    "Hello World! This is the backend server for the course enrollment project.",
  );
});

export default app;
