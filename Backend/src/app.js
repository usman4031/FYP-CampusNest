const express = require("express");
const http = require("http");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");
dotenv.config();
const { Server } = require("socket.io");
const Chat = require("./models/chat.model");
const chatRoutes = require("./routes/chat.routes");
const userRouter = require("./routes/user.routes");
const searchHostelRoutes = require("./routes/search-hostel.routes.js");
const registerHostelRoutes = require("./routes/register-hostel.routes.js");
const compareHostelRoutes = require("./routes/compare-hostel.routes.js");
const bookingRoutes = require("./routes/booking.routes.js");
const feedbackRoutes = require("./routes/feedback.routes.js");
const dashboardRoutes = require("./routes/dashboard.routes.js"); // Add dashboard routes
const hostelprofileRoutes = require("./routes/hostel.routes.js");
const geocodeRoutes = require("./routes/geocode.routes.js");
const notificationRoutes = require("./routes/notification.routes.js");

const { connectDB } = require("./db/index.js");
const { verifyJWT } = require("./middlewares/auth.middleware.js");

const app = express();

// CORS allowed origins
const allowedOrigins = ["http://localhost:5173", "http://localhost:3000"];

// Middleware
app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin like curl, postman, mobile apps etc.
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) === -1) {
        const msg = `The CORS policy for this site does not allow access from the specified Origin: ${origin}`;
        return callback(new Error(msg), false);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

// Only parse JSON for POST, PUT, PATCH
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    express.json()(req, res, next);
  } else {
    next();
  }
});

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(cookieParser());

// Routes
app.use("/api",express.json(), userRouter);
app.use("/api/chats",express.json(), chatRoutes);
app.use("/api/search-hostel",express.json(), searchHostelRoutes);
app.use("/api",express.json(), registerHostelRoutes);
app.use("/api",express.json(), compareHostelRoutes);
app.use("/api",express.json(), bookingRoutes);
app.use("/api",express.json(), feedbackRoutes);
app.use("/api",express.json(), dashboardRoutes);
app.use("/api/hostel-profile", express.json(),hostelprofileRoutes);
app.use("/api", express.json(), geocodeRoutes);
app.use("/api/notifications", express.json(), notificationRoutes);

// Server and Socket setup
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

// Store user socket mappings
const userSockets = new Map();

// WebSocket Real-time Logic
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Join user's personal room for notifications
  socket.on("joinUserRoom", ({ userId }) => {
    socket.join(`user_${userId}`);
    userSockets.set(userId, socket.id);
    console.log(`User ${userId} joined their notification room`);
  });

  socket.on("joinRoom", ({ roomId }) => {
    socket.join(roomId);
    console.log(`User joined chat room: ${roomId}`);
  });

  socket.on("sendMessage", async (data) => {
    const { roomId, senderId, receiverId, message } = data;

    // Emit message to clients
    io.to(roomId).emit("receiveMessage", data);

    // Save message to DB
    try {
      let chat = await Chat.findOne({ roomId });
      const newMessage = { senderId, receiverId, message };

      if (chat) {
        chat.messages.push(newMessage);
      } else {
        chat = new Chat({ roomId, messages: [newMessage] });
      }

      await chat.save();
      console.log("Message saved to DB");
    } catch (err) {
      console.error("Error saving message:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
    // Remove user from socket mapping
    for (const [userId, socketId] of userSockets.entries()) {
      if (socketId === socket.id) {
        userSockets.delete(userId);
        break;
      }
    }
  });
});

// Export io instance for use in other files
app.set('io', io);

module.exports = server;
