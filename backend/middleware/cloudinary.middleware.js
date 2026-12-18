import multer from "multer";
import storage from "../utils/utils.cloudinary.js";

const upload = multer({
  storage,
});

export default upload;
