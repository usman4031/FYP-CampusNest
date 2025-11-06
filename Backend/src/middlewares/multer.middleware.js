const multer = require("multer");
const path = require("path");

// Accept only video files for virtualTour
const videoFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if ([".mp4", ".mov", ".avi"].includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Only video files are allowed (mp4, mov, avi)."), false);
  }
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./public/temp");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({
  storage,
  fileFilter: videoFileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // Limit: 100MB per file
  },
});

// Accept only video files for virtualTour, but allow images/videos for panoramicView
const panoramicFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if ([".mp4", ".mov", ".avi", ".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Only image (jpg, jpeg, png, webp) or video (mp4, mov, avi) files are allowed for panoramic view."), false);
  }
};

const panoramicUpload = multer({
  storage,
  fileFilter: panoramicFileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // Limit: 100MB per file
  },
});

module.exports = { upload, panoramicUpload };
