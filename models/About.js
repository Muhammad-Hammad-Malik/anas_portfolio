const mongoose = require("mongoose");

/**
 * Singleton document backing the landing-page About section.
 * Only one is ever stored; PUT /api/about upserts it.
 */
const AboutSchema = new mongoose.Schema({
  bio: { type: String, default: "" },
  education: {
    institution: { type: String, default: "" },
    degrees: { type: [String], default: [] },
    years: { type: String, default: "" },
  },
  focusAreas: { type: [String], default: [] },
  affiliations: {
    type: [{ role: String, organization: String }],
    default: [],
  },
  languages: { type: [String], default: [] },
});

module.exports = mongoose.model("About", AboutSchema);
