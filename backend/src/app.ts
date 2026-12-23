import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import router from "./app/routes";
import sendResponse from "./app/shared/sendResponse";

const app: Application = express();

app.use(express.json());

app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send(
    "Hello World! This is the backend server for the course enrollment project.",
  );
});

app.use((req: Request, res: Response) => {
  sendResponse(res, {
    status: 404,
    success: false,
    message: "The requested endpoint was not found.",
    data: null,
  });
});

export default app;
