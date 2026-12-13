import { Fragment, createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { isRtlLang, readLang, saveLang, type LangCode } from "@/lib/lessonLanguages";
import { translateUi, type UiVars } from "@/lib/i18n";

type Ctx = {
  lang: LangCode;
  setLang: (c: LangCode) => void;
  /** Translate a UI string by its English text. `{name}` placeholders take `vars`. */
  t: (text: string, vars?: UiVars) => string;
  /** Like `t`, but `{name}` tokens that have a node in `nodes` become that node (for links and bold text). */
  rich: (text: string, nodes: Record<string, ReactNode>, vars?: UiVars) => ReactNode;
};

/** Swap `{name}` tokens for nodes, keeping the rest of the text in order. */
function withNodes(translated: string, nodes: Record<string, ReactNode>): ReactNode {
  return translated.split(/(\{\w+\})/).map((part, i) => {
    const m = /^\{(\w+)\}$/.exec(part);
    return <Fragment key={i}>{m && m[1] in nodes ? nodes[m[1]] : part}</Fragment>;
  });
}

// Outside the provider (for example on the root error screen) text stays English.
const LanguageContext = createContext<Ctx>({
  lang: "en",
  setLang: () => {},
  t: (text: string, vars?: UiVars) => translateUi(text, "en", vars),
  rich: (text: string, nodes: Record<string, ReactNode>, vars?: UiVars) => withNodes(translateUi(text, "en", vars), nodes),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>("en");

  // Read the saved choice after hydration, so server and first render match.
  useEffect(() => {
    setLangState(readLang());
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = isRtlLang(lang) ? "rtl" : "ltr";
  }, [lang]);

  const setLang = (c: LangCode) => {
    setLangState(c);
    saveLang(c);
  };

  const t = useCallback((text: string, vars?: UiVars) => translateUi(text, lang, vars), [lang]);
  const rich = useCallback(
    (text: string, nodes: Record<string, ReactNode>, vars?: UiVars) => withNodes(translateUi(text, lang, vars), nodes),
    [lang],
  );

  return <LanguageContext.Provider value={{ lang, setLang, t, rich }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
