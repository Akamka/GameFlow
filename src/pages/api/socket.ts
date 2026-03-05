import type { NextApiRequest, NextApiResponse } from "next";
import { Server as SocketIOServer } from "socket.io";
import { setIo } from "@/lib/socket";

type NextApiResponseWithSocket = NextApiResponse & {
  socket: {
    server: {
      io?: SocketIOServer;
    };
  };
};

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(
  _req: NextApiRequest,
  res: NextApiResponseWithSocket
) {
  if (!res.socket.server.io) {
    const io = new SocketIOServer(res.socket.server, {
      path: "/api/socket",
      addTrailingSlash: false,
    });
    setIo(io);

    io.on("connection", (socket) => {
      const { projectId, userId } = socket.handshake.query;
      if (typeof projectId === "string" && projectId) {
        socket.join(`project:${projectId}`);
      }
      if (typeof userId === "string" && userId) {
        socket.join(`user:${userId}`);
      }

      socket.on("joinProject", (id: string) => {
        if (typeof id === "string" && id) {
          socket.join(`project:${id}`);
        }
      });

      socket.on("joinUser", (id: string) => {
        if (typeof id === "string" && id) {
          socket.join(`user:${id}`);
        }
      });
    });

    res.socket.server.io = io;
  }

  res.end();
}
