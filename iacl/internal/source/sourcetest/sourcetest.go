// Package sourcetest menyediakan sumber materi tiruan. Hanya diimpor oleh berkas uji.
package sourcetest

import (
	"context"
	"embed"
	"encoding/json"
	"strings"

	"github.com/ask4gaje/kriwils-il/internal/source"
)

//go:embed fixtures/*.json
var fixtures embed.FS

// Mock menyajikan fixture bawaan.
type Mock struct {
	topics       []source.HealthTopic
	destinations []source.Destination
	stories      map[string][]source.Story
}

// NewMock membuat Mock dan memuat fixture bawaan.
func NewMock() (*Mock, error) {
	m := &Mock{stories: map[string][]source.Story{}}
	var topics struct {
		Items []source.HealthTopic `json:"items"`
	}
	if err := readFixture("fixtures/health_topics.json", &topics); err != nil {
		return nil, err
	}
	m.topics = topics.Items
	var dests struct {
		Items []struct {
			source.Destination
			Stories []source.Story `json:"stories"`
		} `json:"items"`
	}
	if err := readFixture("fixtures/destinations.json", &dests); err != nil {
		return nil, err
	}
	for _, d := range dests.Items {
		m.destinations = append(m.destinations, d.Destination)
		m.stories[d.ID] = d.Stories
	}
	return m, nil
}

func readFixture(name string, v any) error {
	b, err := fixtures.ReadFile(name)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

// HealthTopics mengembalikan seluruh topik kesehatan dari fixture.
func (m *Mock) HealthTopics(context.Context) ([]source.HealthTopic, error) { return m.topics, nil }

// source.HealthTopic mengembalikan satu topik kesehatan dari fixture.
func (m *Mock) HealthTopic(_ context.Context, id string) (source.HealthTopic, error) {
	for _, t := range m.topics {
		if t.ID == id {
			return t, nil
		}
	}
	return source.HealthTopic{}, source.ErrNotFound
}

// SearchDestinations mencari destinasi dari fixture berdasarkan nama atau wilayah.
func (m *Mock) SearchDestinations(_ context.Context, q string) ([]source.Destination, error) {
	var out []source.Destination
	for _, d := range m.destinations {
		if containsFold(d.Name, q) || containsFold(d.Region, q) {
			out = append(out, d)
		}
	}
	return out, nil
}

// DestinationStories mengembalikan destinasi beserta cerita-ceritanya dari fixture.
func (m *Mock) DestinationStories(_ context.Context, id string) (source.Destination, []source.Story, error) {
	for _, d := range m.destinations {
		if d.ID == id {
			return d, m.stories[id], nil
		}
	}
	return source.Destination{}, nil, source.ErrNotFound
}

func containsFold(s, sub string) bool {
	return strings.Contains(strings.ToLower(s), strings.ToLower(sub))
}
