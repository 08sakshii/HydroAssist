import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Menu } from "lucide-react";
import { getYearLabel, LATEST_YEAR } from "../config/years";

const langs = ["EN", "HI", "MR"];
const langMap = { EN: "en", HI: "hi", MR: "mr" };

export default function Header({ onOpenSidebar }) {
  const { i18n } = useTranslation();
  const [lang, setLang] = useState("EN");

  const changeLang = (l) => {
    setLang(l);
    i18n.changeLanguage(langMap[l]);
  };

  return (
    <header className="h-16 bg-white border-b border-border flex items-center px-4 lg:px-8 gap-4">
      <button
        onClick={onOpenSidebar}
        className="lg:hidden p-2 rounded-lg hover:bg-subtle"
        aria-label="Open navigation">
        <Menu className="w-5 h-5 text-ink" />
      </button>
      <div className="flex-1" />
      <span className="hidden sm:inline text-xs text-muted">
        Assessment Year:{" "}
        <span className="text-ink font-medium">
          {getYearLabel(LATEST_YEAR)}
        </span>
      </span>
      <div className="flex items-center gap-1 bg-subtle rounded-lg p-0.5">
        {langs.map((l) => (
          <button
            key={l}
            onClick={() => changeLang(l)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              lang === l
                ? "bg-white text-teal shadow-sm"
                : "text-muted hover:text-ink"
            }`}>
            {l}
          </button>
        ))}
      </div>
    </header>
  );
}
