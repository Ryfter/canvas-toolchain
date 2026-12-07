package tasks

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

type mcpHostCase struct {
	Name               string            `json:"name"`
	Platform           string            `json:"platform"`
	PresentFiles       []string          `json:"presentFiles"`
	PresentDirs        []string          `json:"presentDirs"`
	Env                map[string]string `json:"env"`
	Host               string            `json:"host"`
	ExpectInstalled    bool              `json:"expectInstalled"`
	ExpectConfigSuffix string            `json:"expectConfigSuffix"`
	ExpectServersKey   string            `json:"expectServersKey"`
}

func mcpFixturePath(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Join(filepath.Dir(file), "..", "..", "packages", "shared-types", "tests", "fixtures", "mcp-hosts-cases.json")
}

func resolveSupportedHost(id string) (string, ConfigFormat, bool) {
	for _, h := range SupportedHosts() {
		if h.ID == id {
			return h.ResolvePath(), h.Format, true
		}
	}
	return "", 0, false
}

func formatForKey(key string) (ConfigFormat, bool) {
	switch key {
	case "mcpServers":
		return FormatJSONMcpServers, true
	case "servers":
		return FormatJSONServers, true
	case "mcp_servers":
		return FormatTOML, true
	default:
		return 0, false
	}
}

func TestMcpHostsSharedFixture(t *testing.T) {
	raw, err := os.ReadFile(mcpFixturePath(t))
	if err != nil {
		t.Fatalf("shared fixture missing: %v", err)
	}
	var f struct {
		Cases []mcpHostCase `json:"cases"`
	}
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	if len(f.Cases) < 8 {
		t.Fatalf("fixture has %d cases, want at least 8", len(f.Cases))
	}

	covered := map[string]bool{}
	for _, c := range f.Cases {
		if c.Platform != "any" && c.Platform != runtime.GOOS {
			continue
		}
		covered[c.Host] = true
		c := c
		t.Run(c.Name, func(t *testing.T) {
			home := t.TempDir()
			setHome(t, home)
			for key, value := range c.Env {
				t.Setenv(key, strings.ReplaceAll(value, "{home}", home))
			}
			for _, rel := range c.PresentDirs {
				if err := os.MkdirAll(filepath.Join(home, filepath.FromSlash(rel)), 0o755); err != nil {
					t.Fatal(err)
				}
			}
			for _, rel := range c.PresentFiles {
				path := filepath.Join(home, filepath.FromSlash(rel))
				if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(path, []byte("{}"), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			got, format, ok := resolveSupportedHost(c.Host)
			if !ok {
				t.Fatalf("SupportedHosts missing %q", c.Host)
			}
			wantFormat, ok := formatForKey(c.ExpectServersKey)
			if !ok || format != wantFormat {
				t.Errorf("format for %s = %d, want key %s", c.Host, format, c.ExpectServersKey)
			}
			if !c.ExpectInstalled {
				if got != "" {
					t.Errorf("path = %q, want empty", got)
				}
				return
			}
			if !strings.HasSuffix(slash(got), c.ExpectConfigSuffix) {
				t.Errorf("path = %q, want suffix %q", got, c.ExpectConfigSuffix)
			}
		})
	}
	for _, h := range SupportedHosts() {
		if !covered[h.ID] {
			t.Errorf("SupportedHosts %q has no fixture case for %s", h.ID, runtime.GOOS)
		}
	}
}
