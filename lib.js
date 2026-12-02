// =============================================================================
// lib.js — Physical Constants, Experimental Energies (Z = 1..6), and de Vries Alpha
// =============================================================================

const M_PROT = 1.67262192369e-27;   // kg
const M_ELEC = 9.1093837015e-31;    // kg
const M_MUON = 1.883531627e-28;     // kg
const MASS_RATIO = M_PROT / M_ELEC; // ~1836.15267

const C_SPEED = 299792458.0;        // m/s
const C_SQ = C_SPEED * C_SPEED;     // m^2/s^2
const E_CHARGE = 1.602176634e-19;   // C
const KE_COULOMB = 8.9875517923e9;  // N*m^2/C^2
const KEE = KE_COULOMB * E_CHARGE * E_CHARGE; // ~2.30707755e-28 N*m^2
const JOULE_TO_EV = 1.0 / E_CHARGE; // ~6.241509074e18 eV/J

const PLANCK_H = 6.62607015e-34;    // J*s
const HBAR = PLANCK_H / (2 * Math.PI);

// Standard isotope nucleon numbers A for Z = 1..7
const NUCLEON_COUNT = [null, 1, 4, 7, 9, 11, 12, 14];

const ELEMENT_SYMBOLS = [null, "H", "He", "Li", "Be", "B", "C", "N"];

const ELEMENT_NAMES = [
  null,
  "Hydrogen",
  "Helium",
  "Lithium",
  "Beryllium",
  "Boron",
  "Carbon",
  "Nitrogen",
];

// Experimental total binding energies in eV for Z = 1..7: ELEMENT_ENERGIES_EV[Z][Ne]
const ELEMENT_ENERGIES_EV = [
  null,
  [null, -13.598434], // H (Z=1)
  [null, -54.41776, -79.00515], // He (Z=2)
  [null, -122.454, -198.094, -203.486], // Li (Z=3)
  [null, -217.719, -371.61, -389.82, -399.149], // Be (Z=4)
  [null, -340.226, -599.60, -637.53, -662.68, -670.981], // B (Z=5)
  [null, -489.993, -882.08, -946.57, -994.46, -1018.84, -1030.108], // C (Z=6)
  [null, -667.046, -1219.11, -1317.00, -1394.47, -1441.92, -1471.52, -1486.058], // N (Z=7)
];

function calcDeVriesGammaSq(invAlpha, terms = 12) {
  let gamma = 1.0;
  const tau = 2.0 * Math.PI;
  for (let i = terms; i >= 0; i--) {
    gamma = 1.0 + (1.0 / (invAlpha * Math.pow(tau, i))) * gamma;
  }
  return gamma * gamma;
}

function solveDeVriesAlpha(iterations = 15) {
  const gaussianAnsatz = Math.exp((Math.PI * Math.PI) / 2.0);
  let invAlpha = gaussianAnsatz;
  for (let i = 0; i < iterations; i++) {
    invAlpha = gaussianAnsatz / calcDeVriesGammaSq(invAlpha);
  }
  return {
    alpha: 1.0 / invAlpha,
    invAlpha,
  };
}

const DE_VRIES = solveDeVriesAlpha(15);
const ALPHA_DV = DE_VRIES.alpha;
const BOHR_X = KEE / (ALPHA_DV * ALPHA_DV * M_ELEC * C_SQ); // ~5.291772e-11 m
const BOHR_TO_ANGSTROM = BOHR_X * 1e10;                     // ~0.52917721 A / a0
const BOHR_TO_PM = BOHR_X * 1e12;                           // ~52.917721 pm / a0
const HARTREE_EV = (KEE / BOHR_X) * JOULE_TO_EV;            // ~27.211386 eV
const FORCE_AU = KEE / (BOHR_X * BOHR_X);                   // ~8.23872e-8 N
const TIME_AU = HBAR / (KEE / BOHR_X);                      // ~2.41888e-17 s

function getReducedMass(m1, m2) {
  return (m1 * m2) / (m1 + m2);
}

function getNuclearMass(Z) {
  const A = NUCLEON_COUNT[Z] || 2 * Z;
  return A * M_PROT;
}
