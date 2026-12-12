// Package cmd wires the root command and subcommands.
package cmd

import (
	"context"
	"log/slog"
)

// Execute runs the root command. Wire cobra/subcommands here.
func Execute(ctx context.Context, logger *slog.Logger) error {
	logger.InfoContext(ctx, "starting")
	return nil
}
