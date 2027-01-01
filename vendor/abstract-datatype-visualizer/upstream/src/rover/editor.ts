import "../client/embedded/JavaEditorSetup";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import { ThemeManager } from "../client/main/gui/ThemeManager";
import { Settings } from "../client/settings/Settings";
import { GUIFile } from "../client/workspace/File";
import { JavaLanguage } from "../compiler/java/JavaLanguage";
import { ErrorMarker } from "../compiler/common/monacoproviders/ErrorMarker";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import type { IMain } from "../compiler/common/IMain";
import { editorDebug } from "./editorDebug";
import { allmanEdits } from "./allman";
import { roverDarkTheme } from "./darkTheme";
import { RoverModule } from "./RoverModule";
import type {
  Editor,
  EditorHost,
} from "../../../../../src/tools/mars-rover/java/protocol";

window.MonacoEnvironment = { getWorker: () => new EditorWorker() };

function mount(host: EditorHost): Editor {
  const container = document.querySelector<HTMLDivElement>("#editor")!;
  const themes = new ThemeManager(container);
  const themeRoot = window.parent.document.documentElement;
  const updateTheme = () => {
    if (themeRoot.dataset.theme === "dark" && window.frameElement) {
      const style = window.parent.getComputedStyle(window.frameElement);
      monaco.editor.defineTheme("rover-dark", roverDarkTheme(style));
      monaco.editor.setTheme("rover-dark");
    } else {
      themes.switchTheme("light");
    }
  };
  updateTheme();
  const observer = new MutationObserver(updateTheme);
  observer.observe(themeRoot, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const language = JavaLanguage.getInstance();
  const settings = new Settings(undefined, undefined, undefined, undefined);
  settings.setValue("user", "editor.autoSemicolons", false);
  const editor = monaco.editor.create(container, {
    model: null,
    ariaLabel: "Java",
    automaticLayout: true,
    autoIndent: "full",
    formatOnType: true,
    fontSize: matchMedia("(pointer:coarse)").matches ? 16 : 15,
    minimap: { enabled: false },
    lineNumbersMinChars: 2,
    folding: false,
    glyphMargin: true,
    lineDecorationsWidth: 14,
    scrollBeyondLastLine: false,
    stickyScroll: { enabled: false },
    padding: { top: 10 },
    links: false,
    suggestLineHeight: matchMedia("(pointer:coarse)").matches ? 44 : 24,
    suggest: { showWords: false },
    wordBasedSuggestions: "off",
  });

  // Providers look up a workspace and scheduler through IMain. This pane has
  // a single file and no running interpreter, console, accounts or storage.
  const scheduler = { state: SchedulerState.stopped, classObjectRegistry: {} };
  const workspace = {
    getFiles: () => [file],
    getFileForMonacoModel: () => file,
    getModuleForMonacoModel: () => compiler.findModuleByFile(file),
  };
  const main = {
    isEmbedded: () => true,
    getMainEditor: () => editor,
    getReplEditor: () => undefined,
    getBottomDiv: () => undefined,
    getDisassembler: () => undefined,
    getCurrentWorkspace: () => workspace,
    getSettings: () => settings,
    getCurrentProgrammingLanguage: () => language,
    getCompiler: () => compiler,
    getInterpreter: () => ({ isRunningOrPaused: () => false, scheduler }),
  } as unknown as IMain;
  const file = new GUIFile(main, "Mission.java", host.source);
  const compiler = language.registerEditor(main, new ErrorMarker());
  compiler.setAdditionalModules(new RoverModule());
  const model = file.getMonacoModel()!;
  model.updateOptions({ tabSize: 4, insertSpaces: true });
  // This frame only hosts the Rover model. Keep the shared Online-IDE
  // providers and the ADT page's formatting preferences unchanged.
  const selector = { language: model.getLanguageId(), exclusive: true };
  const formatter = monaco.languages.registerDocumentFormattingEditProvider(
    selector,
    {
      provideDocumentFormattingEdits: (document, options) =>
        allmanEdits(document, options.tabSize),
    },
  );
  const braces = monaco.languages.registerOnTypeFormattingEditProvider(
    selector,
    {
      autoFormatTriggerCharacters: ["{"],
      provideOnTypeFormattingEdits: (document, position, _, options) =>
        allmanEdits(document, options.tabSize, position),
    },
  );
  editor.setModel(model);
  const current = editor.createDecorationsCollection();
  const debug = editorDebug(editor, host);
  let disposed = false;
  let issue: monaco.IPosition | undefined;
  compiler.eventManager.on(
    "compilationFinishedWithNewExecutable",
    (executable) => {
      if (disposed || compiler.findModuleByFile(file)?.isDirty()) return;
      scheduler.classObjectRegistry = executable.classObjectRegistry;
      const error = compiler
        .getSortedAndFilteredErrors(file)
        .find((problem) => problem.level === "error");
      debug.revalidate(error ? undefined : compiler.findModuleByFile(file));
      issue = error && {
        lineNumber: error.range.startLineNumber,
        column: error.range.startColumn,
      };
      host.diagnostic(
        issue
          ? `Zeile ${issue.lineNumber}, Spalte ${issue.column} · ${error.message}`
          : "",
      );
    },
  );
  const changes = model.onDidChangeContent(() => {
    debug.revalidate();
    issue = undefined;
    host.diagnostic("");
    host.change(file.getText());
    compiler.setFileDirty(file);
    compiler.triggerCompile();
  });
  compiler.triggerCompile();
  return {
    inspect: debug.inspect,
    breakpoint: debug.breakpoint,
    update(locked, line) {
      editor.updateOptions({ readOnly: locked });
      current.set(
        line
          ? [
              {
                range: new monaco.Range(line, 1, line, 1),
                options: { isWholeLine: true, className: "rover-instruction" },
              },
            ]
          : [],
      );
    },
    format() {
      editor.focus();
      void editor.getAction("editor.action.formatDocument")?.run();
    },
    reveal() {
      if (!issue) return;
      editor.setPosition(issue);
      editor.revealPositionInCenterIfOutsideViewport(issue);
      editor.focus();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      language.mains.delete(main);
      debug.dispose();
      changes.dispose();
      formatter.dispose();
      braces.dispose();
      editor.dispose();
      file.disposeMonacoModel();
    },
  };
}

Object.assign(window, { mountRoverEditor: mount });
