const express = require("express");
const {
  checkout,
  recentTransactions,
  getTransaction,
} = require("../controllers/transactionController");
const { authRequired, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authRequired, requireRole("Pemilik", "Kasir"));
router.post("/", checkout);
router.get("/", recentTransactions);
router.get("/:id", getTransaction);
module.exports = router;
