const express = require("express");
const {
  listInventory,
  createIngredient,
  updateIngredient,
  stockIn,
  usageTrend,
} = require("../controllers/inventoryController");
const { authRequired, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authRequired, requireRole("Pemilik"));
router.get("/", listInventory);
router.get("/tren", usageTrend);
router.post("/", createIngredient);
router.put("/:id", updateIngredient);
router.post("/masuk", stockIn);
module.exports = router;
