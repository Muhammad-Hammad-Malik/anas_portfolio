const mongoose = require("mongoose");

/**
 * A slide in the landing-page hero slider (max 5, enforced at the route layer).
 * `url` is a Cloudinary asset in the `portfolio_hero` folder; `publicId` lets
 * us remove the asset from Cloudinary when the slide is replaced or deleted.
 */
const HeroImageSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("HeroImage", HeroImageSchema);
