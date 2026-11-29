const mongoose = require("mongoose");

/**
 * A testimonial shown in the landing-page Endorsements carousel.
 * `image` is a Cloudinary URL (portfolio_testimonials folder).
 */
const TestimonialSchema = new mongoose.Schema({
  name: { type: String, required: true },
  title: { type: String, required: true },
  image: { type: String },
  quote: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Testimonial", TestimonialSchema);
