export const SERVICE_AREA = Object.freeze({
  state: "Sonora",
  stateCode: "26",
  municipality: "San Luis Río Colorado",
  municipalityCode: "26055",
});

export function isInServiceArea(location) {
  return String(location?.stateCode || "") === SERVICE_AREA.stateCode
    && String(location?.municipalityCode || "") === SERVICE_AREA.municipalityCode;
}
