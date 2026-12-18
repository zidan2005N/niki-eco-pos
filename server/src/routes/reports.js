const express = require("express");
const { summary } = require("../controllers/dashboardController");
const { reports, setOpeningBalance, csv } = require("../controllers/reportController");
const { authRequired, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(authRequired, requireRole("Pemilik"));
router.get("/ringkasan", summary);
router.get("/laporan", reports);
router.get("/laporan/csv", csv);
router.post("/kas", setOpeningBalance);
module.exports = router;
