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
	}
}
