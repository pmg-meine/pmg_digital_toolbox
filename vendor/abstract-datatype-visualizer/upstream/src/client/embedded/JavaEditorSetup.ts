// Both Vite entries must initialize the shared chunk in the same order.
// Load German messages before Monaco and enter the cyclic Java type graph
// through the interpreter, as in the headless build.
import "monaco-editor/esm/nls.messages.de.js";
import "../../compiler/common/interpreter/Interpreter";
