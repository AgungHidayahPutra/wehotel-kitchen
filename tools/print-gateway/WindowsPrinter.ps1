# --------------------------------------------------
# WE Hotel Windows Printer Driver
# --------------------------------------------------

function Initialize-WindowsPrinterDriver {

    if ($PSVersionTable.PSEdition -ne "Desktop") {
        throw "Use Windows PowerShell 5.1 for this printer driver."
    }

    if ("WeHotelWindowsReceiptPrinter" -as [type]) {
        return
    }

    Add-Type -AssemblyName System.Drawing

    $source = @'
using System;
using System.Drawing;
using System.Drawing.Printing;

public static class WeHotelWindowsReceiptPrinter
{
    /*
    |--------------------------------------------------------------------------
    | Create Print Document
    |--------------------------------------------------------------------------
    */

    private static PrintDocument CreateDocument(
        string printerName,
        string documentName
    )
    {
        if (String.IsNullOrWhiteSpace(printerName))
        {
            throw new ArgumentException(
                "Printer name is required."
            );
        }

        bool installed = false;

        foreach (
            string installedName
            in PrinterSettings.InstalledPrinters
        )
        {
            if (String.Equals(
                installedName,
                printerName,
                StringComparison.OrdinalIgnoreCase
            ))
            {
                installed = true;
                break;
            }
        }

        if (!installed)
        {
            throw new InvalidOperationException(
                "Requested printer is not installed."
            );
        }

        PrintDocument document = new PrintDocument();

        try
        {
            document.PrinterSettings.PrinterName =
                printerName;

            if (!document.PrinterSettings.IsValid)
            {
                throw new InvalidOperationException(
                    "Printer configuration is invalid."
                );
            }

            /*
             * Silent printing.
             */

            document.PrintController =
                new StandardPrintController();

            document.DocumentName = documentName;

            document.OriginAtMargins = false;

            document.PrinterSettings.Copies = 1;

            document.PrinterSettings.PrintToFile = false;

            document.PrinterSettings.PrintRange =
                PrintRange.AllPages;

            /*
             * Use the paper configured in Windows Printing
             * Preferences instead of forcing A4.
             */

            document.DefaultPageSettings =
                document.PrinterSettings.DefaultPageSettings;

            document.DefaultPageSettings.Landscape = false;
            document.DefaultPageSettings.Color = false;

            PaperSize selectedPaper =
                document.DefaultPageSettings.PaperSize;

            if (
                selectedPaper == null ||
                selectedPaper.Width <= 0 ||
                selectedPaper.Height <= 0
            )
            {
                throw new InvalidOperationException(
                    "Invalid printer paper size."
                );
            }

            /*
             * Paper dimensions and margins use hundredths
             * of an inch. Narrow paper (up to 4 inches)
             * receives smaller margins.
             */

            bool narrowPaper = selectedPaper.Width <= 400;
            int margin = narrowPaper ? 5 : 50;

            document.DefaultPageSettings.Margins =
                new Margins(margin, margin, margin, margin);

            return document;
        }
        catch
        {
            document.Dispose();
            throw;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Receipt Layout Helpers
    |--------------------------------------------------------------------------
    */

    private static string[] GetReceiptLines(
        string receiptText
    )
    {
        if (String.IsNullOrWhiteSpace(receiptText))
        {
            throw new ArgumentException(
                "Receipt text is empty."
            );
        }

        string normalizedText = receiptText
            .Replace("\r\n", "\n")
            .Replace("\r", "\n");

        return normalizedText.Split(
            new char[] { '\n' },
            StringSplitOptions.None
        );
    }

    private static StringFormat CreateReceiptFormat()
    {
        StringFormat format =
            StringFormat.GenericTypographic;

        format.FormatFlags |=
            StringFormatFlags.NoWrap |
            StringFormatFlags.MeasureTrailingSpaces;

        return format;
    }

    private static Font CreateFittedFont(
        PrintDocument document,
        string[] lines,
        StringFormat format
    )
    {
        PageSettings settings =
            document.DefaultPageSettings;

        PaperSize paper = settings.PaperSize;

        Margins margins = settings.Margins;

        RectangleF requestedArea = new RectangleF(
            margins.Left,
            margins.Top,
            paper.Width - margins.Left - margins.Right,
            paper.Height - margins.Top - margins.Bottom
        );

        RectangleF area = RectangleF.Intersect(
            requestedArea,
            settings.PrintableArea
        );

        float availableWidth = area.Width / 100.0f;

        float availableHeight = area.Height / 100.0f;

        if (
            availableWidth <= 0 ||
            availableHeight <= 0
        )
        {
            throw new InvalidOperationException(
                "Invalid printable area."
            );
        }

        /*
         * Fit a single monospace font to the complete
         * receipt without wrapping or truncating lines.
         * Keep 10 pt on wider paper whenever possible.
         */

        using (
            Graphics graphics =
                document.PrinterSettings.CreateMeasurementGraphics(
                    settings,
                    false
                )
        )
        {
            graphics.PageUnit = GraphicsUnit.Inch;

            for (
                float size = 10.0f;
                size >= 6.0f;
                size -= 0.25f
            )
            {
                Font candidate = new Font(
                    "Consolas",
                    size,
                    FontStyle.Regular,
                    GraphicsUnit.Point
                );

                bool keepFont = false;

                try
                {
                    bool fits =
                        candidate.GetHeight(graphics) * 1.15f
                            <= availableHeight;

                    if (fits)
                    {
                        foreach (string line in lines)
                        {
                            if (line.Length == 0)
                            {
                                continue;
                            }

                            float lineWidth =
                                graphics.MeasureString(
                                    line,
                                    candidate,
                                    new PointF(0, 0),
                                    format
                                ).Width;

                            if (lineWidth > availableWidth)
                            {
                                fits = false;
                                break;
                            }
                        }
                    }

                    if (fits)
                    {
                        keepFont = true;

                        return candidate;
                    }
                }
                finally
                {
                    if (!keepFont)
                    {
                        candidate.Dispose();
                    }
                }
            }
        }

        throw new InvalidOperationException(
            "Receipt cannot fit within the configured paper width."
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Validate Printer
    |--------------------------------------------------------------------------
    */

    public static void Validate(
        string printerName
    )
    {
        using (
            PrintDocument document = CreateDocument(
                printerName,
                "WE Hotel Printer Validation"
            )
        )
        {
            // Validate configuration without printing.
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Validate Receipt Without Printing
    |--------------------------------------------------------------------------
    */

    public static void ValidateReceipt(
        string printerName,
        string receiptText
    )
    {
        string[] lines = GetReceiptLines(receiptText);

        using (
            PrintDocument document = CreateDocument(
                printerName,
                "WE Hotel Receipt Validation"
            )
        )
        using (
            StringFormat format = CreateReceiptFormat()
        )
        using (
            Font font = CreateFittedFont(
                document,
                lines,
                format
            )
        )
        {
            // Layout validation only. No document.Print() call.
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Print Receipt
    |--------------------------------------------------------------------------
    */

    public static void Print(
        string printerName,
        string documentName,
        string receiptText
    )
    {
        string[] lines = GetReceiptLines(receiptText);

        int currentLine = 0;

        int renderedPages = 0;

        bool cancelled = false;

        using (
            PrintDocument document = CreateDocument(
                printerName,
                documentName
            )
        )
        using (
            StringFormat format = CreateReceiptFormat()
        )
        using (
            Font font = CreateFittedFont(
                document,
                lines,
                format
            )
        )
        {
            /*
             * Print page event.
             */

            document.PrintPage += delegate(
                object sender,
                PrintPageEventArgs e
            )
            {
                Graphics graphics = e.Graphics;

                graphics.PageUnit =
                    GraphicsUnit.Inch;

                /*
                 * Keep content inside the actual
                 * printable area of the printer.
                 */

                RectangleF margins = new RectangleF(
                    e.MarginBounds.X,
                    e.MarginBounds.Y,
                    e.MarginBounds.Width,
                    e.MarginBounds.Height
                );

                RectangleF area = RectangleF.Intersect(
                    margins,
                    e.PageSettings.PrintableArea
                );

                float x = (
                    area.Left -
                    e.PageSettings.HardMarginX
                ) / 100.0f;

                float y = (
                    area.Top -
                    e.PageSettings.HardMarginY
                ) / 100.0f;

                float availableWidth =
                    area.Width / 100.0f;

                float availableHeight =
                    area.Height / 100.0f;

                if (
                    availableWidth <= 0 ||
                    availableHeight <= 0
                )
                {
                    throw new InvalidOperationException(
                        "Invalid printable area."
                    );
                }

                /*
                 * Monospace receipt layout.
                 */

                float lineHeight =
                    font.GetHeight(graphics) * 1.15f;

                int linesPerPage = (int)Math.Floor(
                    availableHeight / lineHeight
                );

                if (linesPerPage < 1)
                {
                    throw new InvalidOperationException(
                        "Printable area is too small."
                    );
                }

                /*
                 * Validate receipt width.
                 */

                foreach (string line in lines)
                {
                    if (line.Length == 0)
                    {
                        continue;
                    }

                    float lineWidth =
                        graphics.MeasureString(
                            line,
                            font,
                            new PointF(0, 0),
                            format
                        ).Width;

                    if (lineWidth > availableWidth)
                    {
                        throw new InvalidOperationException(
                            "Receipt line exceeds paper width."
                        );
                    }
                }

                /*
                 * Render receipt lines.
                 */

                int printedLines = 0;

                while (
                    currentLine < lines.Length &&
                    printedLines < linesPerPage
                )
                {
                    graphics.DrawString(
                        lines[currentLine],
                        font,
                        Brushes.Black,
                        new PointF(x, y),
                        format
                    );

                    currentLine++;

                    printedLines++;

                    y += lineHeight;
                }

                renderedPages++;

                /*
                 * Continue on the next page if needed.
                 */

                e.HasMorePages =
                    currentLine < lines.Length;
            };

            /*
             * Detect print cancellation.
             */

            document.EndPrint += delegate(
                object sender,
                PrintEventArgs e
            )
            {
                cancelled = e.Cancel;
            };

            /*
             * Send document to Windows printing.
             */

            document.Print();

            if (
                cancelled ||
                renderedPages == 0 ||
                currentLine < lines.Length
            )
            {
                throw new InvalidOperationException(
                    "Print dispatch could not be confirmed."
                );
            }
        }
    }
}
'@

    Add-Type `
        -TypeDefinition $source `
        -Language CSharp `
        -ReferencedAssemblies @(
            "System.dll",
            "System.Drawing.dll"
        ) `
        -ErrorAction Stop
}

# --------------------------------------------------
# Printer Validation
# --------------------------------------------------

function Test-WindowsReceiptPrinter {

    param(
        [Parameter(Mandatory = $true)]
        [string]$PrinterName,

        [string]$ReceiptText
    )

    Initialize-WindowsPrinterDriver

    $spooler = Get-Service -Name Spooler -ErrorAction Stop

    if ($spooler.Status -ne "Running") {
        throw "Windows Print Spooler is not running."
    }

    if ($PSBoundParameters.ContainsKey("ReceiptText")) {

        [WeHotelWindowsReceiptPrinter]::ValidateReceipt(
            $PrinterName,
            $ReceiptText
        )

    } else {

        [WeHotelWindowsReceiptPrinter]::Validate(
            $PrinterName
        )
    }
}

# --------------------------------------------------
# Send Receipt to Windows Printer
# --------------------------------------------------

function Send-WindowsReceipt {

    param(
        [Parameter(Mandatory = $true)]
        [string]$PrinterName,

        [Parameter(Mandatory = $true)]
        [string]$DocumentName,

        [Parameter(Mandatory = $true)]
        [string]$ReceiptText
    )

    Test-WindowsReceiptPrinter `
        -PrinterName $PrinterName

    [WeHotelWindowsReceiptPrinter]::Print(
        $PrinterName,
        $DocumentName,
        $ReceiptText
    )
}
