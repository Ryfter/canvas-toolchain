package tasks

import (
	"encoding/json"
	"os"
	"path/filepath"
)

// CcHomePath is the Command & Control config directory. The installer only
// reads and merges the module manifest there; it writes no credentials — those
// are collected in the professor's first chat (ct_setup).
func CcHomePath() string {
	return ResolveAppPaths("cc", AppPathEnv{}).Config
}

// atomicWriteBytes writes path via a unique temp file in the same directory.
// A fixed path+".tmp" name collides when two writers run at once, and
// os.WriteFile does not replace the mode of a temp file left behind.
func atomicWriteBytes(path string, data []byte, mode os.FileMode) error {
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dir, "."+filepath.Base(path)+".*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	done := false
	defer func() {
		if !done {
			_ = os.Remove(tmpName)
		}
	}()
	if err := tmp.Chmod(mode); err != nil {
		_ = tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Rename(tmpName, path); err != nil {
		return err
	}
	done = true
	return nil
}

func atomicWriteJSON(path string, v any, mode os.FileMode) error {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return atomicWriteBytes(path, data, mode)
}

func WriteVersionMarker(installDir, version string) error {
	clean := version
	if len(clean) > 0 && (clean[0] == 'v' || clean[0] == 'V') {
		clean = clean[1:]
	}
	return os.WriteFile(filepath.Join(installDir, ".canvas-toolchain-version"), []byte(clean), 0o644)
}
