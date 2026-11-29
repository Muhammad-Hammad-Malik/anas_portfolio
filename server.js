const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");
const cloudinary = require("cloudinary").v2;
const Article = require("./models/Article");
const Video = require("./models/Video");
const Project = require("./models/Project");
const InstagramPost = require("./models/InstagramPost");
const GalleryImage = require("./models/GalleryImage");
const Testimonial = require("./models/Testimonial");
const HeroImage = require("./models/HeroImage");
const About = require("./models/About");
const nodemailer = require("nodemailer");
const streamifier = require("streamifier");

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fieldSize: 100 * 1024 * 1024, // 100 MB for editor content
    fileSize: 20 * 1024 * 1024, // 20 MB for thumbnails
  },
});

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Serverless-friendly connection: connect on demand, reuse a live connection
// across warm invocations, and reconnect if it dropped while the function was
// frozen. Fails fast (instead of queries buffering for 10s) with the real error.
let dbPromise = null;
const connectDB = () => {
  const state = mongoose.connection.readyState;
  if (state === 1) return Promise.resolve();
  if (state === 2 && dbPromise) return dbPromise;
  dbPromise = mongoose
    .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 })
    .then(() => console.log("✅ MongoDB connected"))
    .catch((err) => {
      dbPromise = null;
      throw err;
    });
  return dbPromise;
};

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    res.status(503).json({ error: "Database unavailable" });
  }
});

// ================= helper: Cloudinary stream upload =================
const uploadBufferToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });

app.post("/api/upload/inline", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file" });
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "portfolio_inline",
    );
    res.json({ location: uploaded.secure_url });
  } catch (err) {
    console.error("Inline upload failed:", err);
    res.status(500).json({ error: "Upload failed" });
  }
});

// ================= ARTICLES =================
app.post("/api/articles", upload.single("thumbnail"), async (req, res) => {
  try {
    const { name, description, date, content } = req.body;
    let thumbnailUrl = "";
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_articles",
      );
      thumbnailUrl = uploaded.secure_url;
    }
    const newArticle = new Article({
      name,
      description,
      date,
      thumbnail: thumbnailUrl,
      content,
    });
    const saved = await newArticle.save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/articles", async (req, res) => {
  try {
    const articles = await Article.find(
      {},
      "name description thumbnail date",
    ).sort({ date: -1 });
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/articles/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const deleted = await Article.findOneAndDelete({ name });
    if (!deleted) return res.status(404).json({ error: "Article not found" });
    res.json({ message: `Article '${name}' deleted successfully` });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/articles/:name", upload.single("thumbnail"), async (req, res) => {
  try {
    const { name } = req.params;
    const { name: newName, description, date, content } = req.body;
    const update = { description, date, content };
    if (newName) update.name = newName;
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_articles",
      );
      update.thumbnail = uploaded.secure_url;
    }
    const updated = await Article.findOneAndUpdate({ name }, update, { new: true });
    if (!updated) return res.status(404).json({ error: "Article not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/articles/detail/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const article = await Article.findOne(
      { name },
      "name description date thumbnail content",
    );
    if (!article) return res.status(404).json({ error: "Article not found" });
    res.json(article);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/articles/latest", async (req, res) => {
  try {
    const articles = await Article.find({}, "name description thumbnail date")
      .sort({ date: -1 })
      .limit(3);
    res.json(articles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= PROJECTS =================
app.post("/api/projects", upload.single("thumbnail"), async (req, res) => {
  try {
    const { name, description, date, content } = req.body;
    let thumbnailUrl = "";
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_projects",
      );
      thumbnailUrl = uploaded.secure_url;
    }
    const newProject = new Project({
      name,
      description,
      date,
      thumbnail: thumbnailUrl,
      content,
    });
    const saved = await newProject.save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/projects", async (req, res) => {
  try {
    const projects = await Project.find(
      {},
      "name description thumbnail date",
    ).sort({ date: -1 });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/projects/latest", async (req, res) => {
  try {
    const projects = await Project.find({}, "name description thumbnail date")
      .sort({ date: -1 })
      .limit(3);
    res.json(projects);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/projects/detail/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const project = await Project.findOne(
      { name },
      "name description date thumbnail content",
    );
    if (!project) return res.status(404).json({ error: "Project not found" });
    res.json(project);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/projects/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const deleted = await Project.findOneAndDelete({ name });
    if (!deleted) return res.status(404).json({ error: "Project not found" });
    res.json({ message: `Project '${name}' deleted successfully` });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/projects/:name", upload.single("thumbnail"), async (req, res) => {
  try {
    const { name } = req.params;
    const { name: newName, description, date, content } = req.body;
    const update = { description, date, content };
    if (newName) update.name = newName;
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_projects",
      );
      update.thumbnail = uploaded.secure_url;
    }
    const updated = await Project.findOneAndUpdate({ name }, update, { new: true });
    if (!updated) return res.status(404).json({ error: "Project not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= VIDEOS =================
app.get("/api/videos", async (req, res) => {
  try {
    const videos = await Video.find().sort({ date: -1 });
    res.json(videos);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/videos", async (req, res) => {
  try {
    const { title, description, date, youtubeUrl } = req.body;
    const newVideo = new Video({ title, description, date, youtubeUrl });
    await newVideo.save();
    res.json(newVideo);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/videos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Video.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: "Video not found" });
    res.json({ message: "Video deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/videos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, date, youtubeUrl } = req.body;
    const updated = await Video.findByIdAndUpdate(
      id,
      { title, description, date, youtubeUrl },
      { new: true },
    );
    if (!updated) return res.status(404).json({ error: "Video not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/videos/latest", async (req, res) => {
  try {
    const videos = await Video.find().sort({ date: -1 }).limit(3);
    res.json(videos);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= INSTAGRAM POSTS =================
app.get("/api/instagram-posts", async (req, res) => {
  try {
    const posts = await InstagramPost.find().sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/instagram-posts", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== "string" || !url.trim()) {
      return res.status(400).json({ error: "URL is required" });
    }
    const newPost = new InstagramPost({ url: url.trim() });
    const saved = await newPost.save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/instagram-posts/:id", async (req, res) => {
  try {
    const deleted = await InstagramPost.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Post not found" });
    res.json({ message: "Post deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= TESTIMONIALS =================
app.get("/api/testimonials", async (req, res) => {
  try {
    const items = await Testimonial.find().sort({ createdAt: 1 });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/testimonials", upload.single("image"), async (req, res) => {
  try {
    const { name, title, quote } = req.body;
    if (!name || !title || !quote) {
      return res.status(400).json({ error: "name, title and quote are required" });
    }
    let image = "";
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_testimonials",
      );
      image = uploaded.secure_url;
    }
    const saved = await new Testimonial({ name, title, quote, image }).save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/testimonials/:id", upload.single("image"), async (req, res) => {
  try {
    const { name, title, quote } = req.body;
    const update = {};
    if (name) update.name = name;
    if (title) update.title = title;
    if (quote) update.quote = quote;
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        "portfolio_testimonials",
      );
      update.image = uploaded.secure_url;
    }
    const updated = await Testimonial.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!updated) return res.status(404).json({ error: "Testimonial not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/testimonials/:id", async (req, res) => {
  try {
    const deleted = await Testimonial.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Testimonial not found" });
    res.json({ message: "Testimonial deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= HERO SLIDER =================
const HERO_MAX = 5;

const destroyCloudinaryAsset = (publicId) =>
  publicId
    ? cloudinary.uploader.destroy(publicId).catch((e) => console.error(e))
    : Promise.resolve();

app.get("/api/hero", async (req, res) => {
  try {
    const images = await HeroImage.find().sort({ createdAt: 1 }).limit(HERO_MAX);
    res.json(images);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/hero", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file" });
    const count = await HeroImage.countDocuments();
    if (count >= HERO_MAX) {
      return res.status(400).json({
        error: `Hero slider full (max ${HERO_MAX}). Delete one to add another.`,
      });
    }
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "portfolio_hero",
    );
    const saved = await new HeroImage({
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    }).save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/hero/:id", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file" });
    const existing = await HeroImage.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Image not found" });
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "portfolio_hero",
    );
    const oldPublicId = existing.publicId;
    existing.url = uploaded.secure_url;
    existing.publicId = uploaded.public_id;
    const saved = await existing.save();
    await destroyCloudinaryAsset(oldPublicId);
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/hero/:id", async (req, res) => {
  try {
    const deleted = await HeroImage.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Image not found" });
    await destroyCloudinaryAsset(deleted.publicId);
    res.json({ message: "Image deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= ABOUT =================
const cleanList = (arr) =>
  (Array.isArray(arr) ? arr : [])
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean);

// Returns null when nothing has been saved yet so the site can use its defaults.
app.get("/api/about", async (req, res) => {
  try {
    const about = await About.findOne();
    res.json(about);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.put("/api/about", async (req, res) => {
  try {
    const { bio, education = {}, focusAreas, affiliations, languages } = req.body;
    const update = {
      bio: typeof bio === "string" ? bio.trim() : "",
      education: {
        institution: String(education.institution || "").trim(),
        degrees: cleanList(education.degrees),
        years: String(education.years || "").trim(),
      },
      focusAreas: cleanList(focusAreas),
      affiliations: (Array.isArray(affiliations) ? affiliations : [])
        .map((a) => ({
          role: String(a?.role || "").trim(),
          organization: String(a?.organization || "").trim(),
        }))
        .filter((a) => a.role),
      languages: cleanList(languages),
    };
    const saved = await About.findOneAndUpdate({}, update, {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    });
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= GALLERY =================
const GALLERY_MAX = 12;

app.get("/api/gallery", async (req, res) => {
  try {
    const images = await GalleryImage.find()
      .sort({ createdAt: 1 })
      .limit(GALLERY_MAX);
    res.json(images);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/gallery", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file" });
    const count = await GalleryImage.countDocuments();
    if (count >= GALLERY_MAX) {
      return res.status(400).json({
        error: `Gallery full (max ${GALLERY_MAX}). Delete one to add another.`,
      });
    }
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "portfolio_gallery",
    );
    const newImage = new GalleryImage({ url: uploaded.secure_url });
    const saved = await newImage.save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/gallery/:id", async (req, res) => {
  try {
    const deleted = await GalleryImage.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Image not found" });
    res.json({ message: "Image deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ================= CONTACT EMAIL =================
app.post("/api/send-email", async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: "All fields are required" });
  }
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"Portfolio Contact Form" <${process.env.EMAIL_USER}>`,
      to: "anasir.connect@gmail.com",
      subject: `New Message from ${name}: ${subject}`,
      html: `
        <h3>New Contact Form Submission</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p><strong>Message:</strong><br/>${message}</p>
      `,
    };

    await transporter.sendMail(mailOptions);
    res.json({ success: true, message: "Email sent successfully" });
  } catch (err) {
    console.error("Error sending email:", err);
    res.status(500).json({ success: false, error: "Failed to send email" });
  }
});

// ================= AUTH =================
app.post("/api/login", (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res
      .status(400)
      .json({ success: false, message: "Password is required" });
  }
  if (password === process.env.ADMIN_PASSWORD) {
    return res.json({ success: true, message: "Login successful" });
  }
  return res.status(401).json({ success: false, message: "Invalid password" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
