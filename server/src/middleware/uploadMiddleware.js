import multer from "multer";

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const isCSV = file.originalname.toLowerCase().endsWith(".csv");

  if (isCSV) {
    cb(null, true);
  } else {
    cb(new Error("Only CSV files are allowed."));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

const uploadCSVFile = (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (error) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "CSV file must not exceed 5 MB."
          : error.message;

      return res.status(400).json({
        success: false,
        message,
      });
    }

    next();
  });
};

export default uploadCSVFile;