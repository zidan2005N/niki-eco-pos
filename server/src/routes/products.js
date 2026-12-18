const express = require("express");
const {
  listProducts,
  categories,
  getProduct,
  createProduct,
  updateProduct,
  toggleAvailability,
  deleteProduct,
} = require("../controllers/productController");
const { authRequired, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authRequired);
router.get("/", listProducts);
router.get("/kategori", categories);
router.get("/:id", getProduct);
router.post("/", requireRole("Pemilik"), createProduct);
router.put("/:id", requireRole("Pemilik"), updateProduct);
router.patch("/:id/tersedia", requireRole("Pemilik"), toggleAvailability);
router.delete("/:id", requireRole("Pemilik"), deleteProduct);
module.exports = router;
