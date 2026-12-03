import { App, PluginSettingTab, Setting } from "obsidian";
import type WorkCardsPlugin from "./main";

export class WorkCardsSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: WorkCardsPlugin,
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		const s = this.plugin.settings;

		new Setting(containerEl).setName("Textauszug").setHeading();

		new Setting(containerEl)
			.setName("Kopierknopf zeigen")
			.setDesc("Knopf oben rechts, der den Text des Auszugs kopiert. Einzelne Auszüge: kopieren: nein")
			.addToggle((t) =>
				t.setValue(s.copyButton).onChange(async (v) => {
					s.copyButton = v;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Lange Auszüge kürzen ab")
			.setDesc("Zeilen, nach denen ein Auszug eingeklappt wird (0 = nie). Einzelne Auszüge: zeilen: 8")
			.addText((t) =>
				t
					.setPlaceholder("0")
					.setValue(String(s.collapseLines))
					.onChange(async (v) => {
						const n = Number(v.trim() || "0");
						if (!Number.isInteger(n) || n < 0) return;
						s.collapseLines = n;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Name beim Einfügen")
			.setDesc("Welchen Codeblock-Namen der Befehl „Textauszug einfügen“ schreibt. Gelesen werden immer beide.")
			.addDropdown((d) =>
				d
					.addOption("auszug", "auszug")
					.addOption("excerpt", "excerpt")
					.setValue(s.excerptBlock)
					.onChange(async (v) => {
						s.excerptBlock = v === "excerpt" ? "excerpt" : "auszug";
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl).setName("Doku-Navigation").setHeading();

		new Setting(containerEl)
			.setName("Doku-Navigation zeigen")
			.setDesc(
				"Seitenleiste mit dem Baum aus jeder _nav.md im Vault (je Datei ein Set). Ist auch Homelab Views mit eingeschalteter Navigation aktiv, zeigt nur Homelab Views sie.",
			)
			.addToggle((t) =>
				t.setValue(s.docNav).onChange(async (v) => {
					s.docNav = v;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Set folgt der Notiz")
			.setDesc("Öffnest du eine Notiz, die im sichtbaren Set nicht vorkommt, wechselt die Seitenleiste zum Tab des Sets ihres Ordners (nächste _nav.md darüber).")
			.addToggle((t) =>
				t.setValue(s.docNavFollow).onChange(async (v) => {
					s.docNavFollow = v;
					await this.plugin.saveSettings();
				}),
			);
	}
}
