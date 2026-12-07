module.exports = {
  default: {
    paths: ["test/bdd/features/**/*.feature"],
    require: ["test/bdd/support/**/*.cjs", "test/bdd/steps/**/*.cjs"],
    format: ["progress"],
  },
};
