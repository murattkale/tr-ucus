// JSBSim (LGPL-2.1) ile JavaScript arasındaki ince köprü.
#include <emscripten/bind.h>
#include <string>
#include "FGFDMExec.h"
#include "initialization/FGInitialCondition.h"
#include "models/FGPropulsion.h"
#include "input_output/FGPropertyManager.h"
#include "simgear/misc/sg_path.hxx"
using namespace emscripten;
class Sim {
  JSBSim::FGFDMExec fdm;
public:
  Sim() { fdm.SetDebugLevel(0); fdm.SetRootDir(SGPath("/fdm")); fdm.SetAircraftPath(SGPath("aircraft"));
          fdm.SetEnginePath(SGPath("engine")); fdm.SetSystemsPath(SGPath("systems")); }
  bool load(const std::string& m, double dt) { fdm.Setdt(dt); return fdm.LoadModel(m); }
  bool runIC() { return fdm.RunIC(); }
  bool run(int n) { for (int i = 0; i < n; ++i) if (!fdm.Run()) return false; return true; }
  void startEngine() { fdm.GetPropulsion()->InitRunning(-1); }
  double get(const std::string& p) { return fdm.GetPropertyValue(p); }
  void set(const std::string& p, double v) { fdm.SetPropertyValue(p, v); }
  std::string catalog(const std::string& f) { return fdm.QueryPropertyCatalog(f); }
};
EMSCRIPTEN_BINDINGS(sim) {
  class_<Sim>("Sim").constructor<>().function("load", &Sim::load).function("runIC", &Sim::runIC)
    .function("run", &Sim::run).function("startEngine", &Sim::startEngine)
    .function("get", &Sim::get).function("set", &Sim::set).function("catalog", &Sim::catalog);
}
