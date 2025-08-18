import {
	App,
	Editor,
	MarkdownView,
	Modal,
	Notice,
	Plugin,
	PluginSettingTab,
	Setting,
} from "obsidian";
import { ListBucketsCommand, S3Client } from "@aws-sdk/client-s3";

// Remember to rename these classes and interfaces!

interface CloudLiftSettings {
	accessKeyId: string;
	secretAccessKey: string;
	bucketName: string;
}

const DEFAULT_SETTINGS: CloudLiftSettings = {
	accessKeyId: "",
	secretAccessKey: "",
	bucketName: "",
};

export default class CloudLiftPlugin extends Plugin {
	settings: CloudLiftSettings;
	s3Client: S3Client;
	bucketOptions: string[];

	async onload() {
		await this.loadSettings();
		this.initS3Client();
		await this.loadBucketOptions();

		// This creates an icon in the left ribbon.
		const ribbonIconEl = this.addRibbonIcon(
			"dice",
			"Sample Plugin",
			(evt: MouseEvent) => {
				// Called when the user clicks the icon.
				new Notice("This is a notice!");
			},
		);
		// Perform additional things with the ribbon
		ribbonIconEl.addClass("my-plugin-ribbon-class");

		// This adds a status bar item to the bottom of the app. Does not work on mobile apps.
		const statusBarItemEl = this.addStatusBarItem();
		statusBarItemEl.setText("Status Bar Text");

		// This adds a simple command that can be triggered anywhere
		this.addCommand({
			id: "open-sample-modal-simple",
			name: "Open sample modal (simple)",
			callback: () => {
				new SampleModal(this.app).open();
			},
		});
		// This adds an editor command that can perform some operation on the current editor instance
		this.addCommand({
			id: "sample-editor-command",
			name: "Sample editor command",
			editorCallback: (editor: Editor, view: MarkdownView) => {
				console.log(editor.getSelection());
				editor.replaceSelection("Sample Editor Command");
			},
		});
		// This adds a complex command that can check whether the current state of the app allows execution of the command
		this.addCommand({
			id: "open-sample-modal-complex",
			name: "Open sample modal (complex)",
			checkCallback: (checking: boolean) => {
				// Conditions to check
				const markdownView =
					this.app.workspace.getActiveViewOfType(MarkdownView);
				if (markdownView) {
					// If checking is true, we're simply "checking" if the command can be run.
					// If checking is false, then we want to actually perform the operation.
					if (!checking) {
						new SampleModal(this.app).open();
					}

					// This command will only show up in Command Palette when the check function returns true
					return true;
				}
			},
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new SampleSettingTab(this.app, this));

		// If the plugin hooks up any global DOM events (on parts of the app that doesn't belong to this plugin)
		// Using this function will automatically remove the event listener when this plugin is disabled.
		this.registerDomEvent(document, "click", (evt: MouseEvent) => {
			// console.log("click", evt);
		});

		// When registering intervals, this function will automatically clear the interval when the plugin is disabled.
		this.registerInterval(
			window.setInterval(() => console.log("setInterval"), 5 * 60 * 1000),
		);
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			await this.loadData(),
		);
	}

	initS3Client() {
		if (this.hasR2Settings()) {
			this.s3Client = new S3Client({
				region: "auto",
				endpoint: "https://t3.storage.dev",
				credentials: {
					accessKeyId: this.settings.accessKeyId,
					secretAccessKey: this.settings.secretAccessKey,
				},
			});
		}
	}

	async loadBucketOptions() {
		const res = await this.s3Client.send(new ListBucketsCommand({}));

		if (res.Buckets) {
			this.bucketOptions = res.Buckets.map((bucket) => bucket.Name ?? "");
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	hasR2Settings(): boolean {
		return (
			this.settings.accessKeyId.length > 0 &&
			this.settings.secretAccessKey.length > 0
		);
	}
}

class SampleModal extends Modal {
	constructor(app: App) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.setText("Woah!");
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}

class SampleSettingTab extends PluginSettingTab {
	plugin: CloudLiftPlugin;

	constructor(app: App, plugin: CloudLiftPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		// Access Key ID
		new Setting(containerEl)
			.setName("Access Key ID")
			.setDesc("Access Key ID for your S3 compatible storage account")
			.addText((text) =>
				text
					.setPlaceholder("Enter your Access Key ID")
					.setValue(this.plugin.settings.accessKeyId)
					.onChange(async (value) => {
						this.plugin.settings.accessKeyId = value;
						await this.plugin.saveSettings();
					}),
			);

		// Secret Access Key
		new Setting(containerEl)
			.setName("Secret Access Key")
			.setDesc("Secret Access Key for your S3 compatible storage account")
			.addText((text) =>
				text
					.setPlaceholder("Enter your Secret Access Key")
					.setValue(this.plugin.settings.secretAccessKey)
					.onChange(async (value) => {
						this.plugin.settings.secretAccessKey = value;
						await this.plugin.saveSettings();
					}),
			);

		// Bucket Name
		new Setting(containerEl)
			.setName("Bucket Name")
			.setDesc("Where to backup your files")
			.addDropdown((dropdown) => {
				for (const bucket of this.plugin.bucketOptions) {
					dropdown.addOption(bucket, bucket);
				}

				dropdown
					.setValue(this.plugin.settings.bucketName)
					.onChange(async (value) => {
						this.plugin.settings.bucketName = value;
						await this.plugin.saveSettings();
					});
			});
	}
}
