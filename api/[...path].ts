import app from "../server/_core/index";

// All /api/* endpoints are handled by the shared Express application:
// tRPC, OAuth, health/config, media upload sessions, and byte-range streaming.
export default app;
