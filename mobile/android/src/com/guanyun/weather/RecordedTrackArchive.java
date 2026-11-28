package com.guanyun.weather;

import android.content.Context;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** The existing JSON track collection, held in app-private storage when Web Storage is too small. */
final class RecordedTrackArchive {
    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "saved-tracks-v1.json"));
    }

    // null means the Web Storage copy is still authoritative. An unreadable archive must never look absent.
    static synchronized String read(Context context) {
        AtomicFile archive = file(context);
        try {
            return new String(archive.readFully(), StandardCharsets.UTF_8);
        } catch (FileNotFoundException absent) {
            return archive.getBaseFile().exists() ? "" : null;
        } catch (Exception failure) {
            return "";
        }
    }

    static synchronized boolean write(Context context, String json) {
        if (json == null || !json.startsWith("[") || !json.endsWith("]")) return false;
        AtomicFile archive = file(context);
        File base = archive.getBaseFile();
        File temporary = new File(base.getParentFile(), base.getName() + ".write");
        try {
            try (FileOutputStream output = new FileOutputStream(temporary)) {
                output.write(json.getBytes(StandardCharsets.UTF_8));
                output.flush();
                output.getFD().sync();
            }
            Files.move(temporary.toPath(), base.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            // Remove remnants from an interrupted write by the previous AtomicFile writer.
            new File(base.getPath() + ".bak").delete();
            new File(base.getPath() + ".new").delete();
            return json.equals(read(context));
        } catch (Exception failure) {
            temporary.delete();
            return false;
        }
    }
}
