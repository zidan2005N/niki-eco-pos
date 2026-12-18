const OPEN_HOUR = 6;
const CLOSE_HOUR = 12;

function hourLabel(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function operatingHours() {
  const hours = [];
  for (let hour = OPEN_HOUR; hour <= CLOSE_HOUR; hour += 1) hours.push(hour);
  return hours;
}

module.exports = { OPEN_HOUR, CLOSE_HOUR, hourLabel, operatingHours };
