import org.gradle.api.DefaultTask;
import org.gradle.api.file.DirectoryProperty;
import org.gradle.api.file.RegularFileProperty;
import org.gradle.api.tasks.InputDirectory;
import org.gradle.api.tasks.InputFile;
import org.gradle.api.tasks.OutputDirectory;
import org.gradle.api.tasks.TaskAction;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

public abstract class SyncMorphYouAssetsTask extends DefaultTask {
    @InputDirectory
    public abstract DirectoryProperty getSrcDir();

    @InputDirectory
    public abstract DirectoryProperty getIconsDir();

    @InputFile
    public abstract RegularFileProperty getManifestFile();

    @OutputDirectory
    public abstract DirectoryProperty getOutputDirectory();

    @TaskAction
    public void sync() throws IOException {
        File out = getOutputDirectory().get().getAsFile();
        deleteRecursively(out);
        if (!out.mkdirs() && !out.isDirectory()) {
            throw new IllegalStateException("Could not create " + out);
        }
        copyTree(getSrcDir().get().getAsFile(), new File(out, "src"));
        copyTree(getIconsDir().get().getAsFile(), new File(out, "icons"));
        Files.copy(getManifestFile().get().getAsFile().toPath(), new File(out, "manifest.json").toPath(), StandardCopyOption.REPLACE_EXISTING);
    }

    private static void copyTree(File from, File to) throws IOException {
        if (!from.exists()) {
            throw new IllegalStateException("Missing " + from);
        }
        if (from.isDirectory()) {
            if (!to.exists() && !to.mkdirs()) {
                throw new IllegalStateException("Could not create " + to);
            }
            File[] children = from.listFiles();
            if (children == null) return;
            for (File child : children) {
                copyTree(child, new File(to, child.getName()));
            }
            return;
        }
        Files.copy(from.toPath(), to.toPath(), StandardCopyOption.REPLACE_EXISTING);
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) deleteRecursively(child);
        }
        if (!file.delete() && file.exists()) {
            throw new IllegalStateException("Could not delete " + file);
        }
    }
}
