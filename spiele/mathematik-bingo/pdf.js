import { GAME_MODES } from "./content.js";
import { isFreePaperCode, paperStartCode } from "./codes.js";
import { describeBingoSettings } from "./paper-settings.js";
import { graphLayout, graphAxisModel, geometryFigureModel } from "./figures.js";
import { splitMixedFraction } from "./math.js";
import { jsPDF } from "./vendor/jspdf.js";

// DejaVu Sans-Subset mit π und tiefgestellten Ziffern (Lizenz im HTML-Einstieg).
const PDF_MATH_FONT = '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Aw7+Aw0MFgUN/gMMARAFDBYDC/4DChADCf4DCAItBQj+AwcUAwZkAwQBEAUE/gNAFQMCLQUD/gMCARAFAi0DARADAP4DAbgBZIWNASsrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKwArKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrHQE1ALgAywDLAMEAqgCcAaYAuABmAAAAcQDLAKACsgCFAHUAuADDAcsBiQItAMsApgDwANMAqgCHAMsDqgQAAUoAMwDLAAAA2QUCAPQBVAC0AJwBOQEUATkHBgQABE4EtARSBLgE5wTNADcEcwTNBGAEcwEzA6IFVgWmBVYFOQPFAhIAyQAfALgB3wBzALoD6QMzA7wERAQOAN8DzQOqAOUDqgQEAAAAywCPAKQAewC4ABQBbwB/AnsCUgCPAMcFzQCaAJoAbwDLAM0BngHTAPAAugGDANUAmAMEAkgAngHVAMEAywD2AIMDVAJ/AAADMwJmANMAxwCkAM0AjwCaAHMEAAXVAQoA/gIrAKQAtACcAAAAYgCcAAAAHQMtBdUF1QXVBfAAfwB7AFQApAa4BhQHIwHTALgAywCmAcMB7AaTAKAA0wNcA3ED2wGFBCMEqARIAI8BOQEUATkDYACPBdUBmgYUByMGZgF5BGAEYARgBHsAnAAAAncEYAGqAOkEYAdiAHsAxQB/AnsAAAC0AlIFzQBmALwAZgB3BhAAzQE7AYUDiQCPAHsAAAAdAM0HSgQvAJwAnAAAB30AbwAAAG8DNQBqAG8AewCuALIALQOWAI8CewD2AIMDVAY3BfYAjwCcBOECZgCPAY0C9gDNA0QAKQBmBO4AcwAAFAAAlgAAAAAAAABPAHsAuQDCAMsAAAABAF4CnAK0BfAAGABKQCQAfQYEABd9BgYEQgQCAA7dDwDdAvcL3Q8SkRkADgh+ARUOAxkQ3MTUxOwROTEAEPTE7PzsEO4REjkwS1NYBxAF7RcyBwXtWSIBIRUhNTY3ADU0JiMiBgc1NjYzMhYVFAEGAQwBqP2qIj8BWGhVNHpITYU5ka7+tTgDDnJuHzgBMV5CUSMjexwchGyL/uQwAAEAiQKcAsUF3wAKACxAGAcA3QkD3QQC3Qn3BZELCHwGXQN8AXwACxDc9OT85DEAEPTs7NTsEO4yMBMzEQc1NzMRMxUhnMzf5onN/dcDCgJjKXQn/StuAAABAEr/2QSYBGAAFwAvQAsZCgESCAMTCAAWGBDcxOzU7MTEzDFADAeHDowVAxMXhwC8FQAv9OwyMhD07DATIRUjERQWMzI2NxUGBiMiJjURIREjESNKBDGNMTcPLAcjSiV4XP5jvI8EYLj9UEg/BQGFDQyDsAKc/FgDqAD//wCJAAACxQNDEgcAAgAA/WT//wBeAAACtANUEgcAAQAA/WQAAAAAABIA3gABAAAAAAAAAJgAAAABAAAAAAABAA4AmAABAAAAAAACAAQApgABAAAAAAADAA4AmAABAAAAAAAEAA4AmAABAAAAAAAFAAwAqgABAAAAAAAGAA4AmAABAAAAAAANEp0AtgABAAAAAAAOADQTUwADAAEECQAAATAThwADAAEECQABABwUtwADAAEECQACAAgU0wADAAEECQADABwUtwADAAEECQAEABwUtwADAAEECQAFABgU2wADAAEECQAGABwUtwADAAEECQANJToU8wADAAEECQAOAGg6LUNvcHlyaWdodCAoYykgMjAwMyBieSBCaXRzdHJlYW0sIEluYy4gQWxsIFJpZ2h0cyBSZXNlcnZlZC4KQ29weXJpZ2h0IChjKSAyMDA2IGJ5IFRhdm1qb25nIEJhaC4gQWxsIFJpZ2h0cyBSZXNlcnZlZC4KRGVqYVZ1IGNoYW5nZXMgYXJlIGluIHB1YmxpYyBkb21haW4KTWF0aGVCaW5nb01hdGhCb29rVmVyc2lvbiAyLjM3Rm9udHMgYXJlIChjKSBCaXRzdHJlYW0gKHNlZSBiZWxvdykuIERlamFWdSBjaGFuZ2VzIGFyZSBpbiBwdWJsaWMgZG9tYWluLiBHbHlwaHMgaW1wb3J0ZWQgZnJvbSBBcmV2IGZvbnRzIGFyZSAoYykgVGF2bWp1bmcgQmFoIChzZWUgYmVsb3cpCgpCaXRzdHJlYW0gVmVyYSBGb250cyBDb3B5cmlnaHQKLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tCgpDb3B5cmlnaHQgKGMpIDIwMDMgYnkgQml0c3RyZWFtLCBJbmMuIEFsbCBSaWdodHMgUmVzZXJ2ZWQuIEJpdHN0cmVhbSBWZXJhIGlzCmEgdHJhZGVtYXJrIG9mIEJpdHN0cmVhbSwgSW5jLgoKUGVybWlzc2lvbiBpcyBoZXJlYnkgZ3JhbnRlZCwgZnJlZSBvZiBjaGFyZ2UsIHRvIGFueSBwZXJzb24gb2J0YWluaW5nIGEgY29weQpvZiB0aGUgZm9udHMgYWNjb21wYW55aW5nIHRoaXMgbGljZW5zZSAoIkZvbnRzIikgYW5kIGFzc29jaWF0ZWQKZG9jdW1lbnRhdGlvbiBmaWxlcyAodGhlICJGb250IFNvZnR3YXJlIiksIHRvIHJlcHJvZHVjZSBhbmQgZGlzdHJpYnV0ZSB0aGUKRm9udCBTb2Z0d2FyZSwgaW5jbHVkaW5nIHdpdGhvdXQgbGltaXRhdGlvbiB0aGUgcmlnaHRzIHRvIHVzZSwgY29weSwgbWVyZ2UsCnB1Ymxpc2gsIGRpc3RyaWJ1dGUsIGFuZC9vciBzZWxsIGNvcGllcyBvZiB0aGUgRm9udCBTb2Z0d2FyZSwgYW5kIHRvIHBlcm1pdApwZXJzb25zIHRvIHdob20gdGhlIEZvbnQgU29mdHdhcmUgaXMgZnVybmlzaGVkIHRvIGRvIHNvLCBzdWJqZWN0IHRvIHRoZQpmb2xsb3dpbmcgY29uZGl0aW9uczoKClRoZSBhYm92ZSBjb3B5cmlnaHQgYW5kIHRyYWRlbWFyayBub3RpY2VzIGFuZCB0aGlzIHBlcm1pc3Npb24gbm90aWNlIHNoYWxsCmJlIGluY2x1ZGVkIGluIGFsbCBjb3BpZXMgb2Ygb25lIG9yIG1vcmUgb2YgdGhlIEZvbnQgU29mdHdhcmUgdHlwZWZhY2VzLgoKVGhlIEZvbnQgU29mdHdhcmUgbWF5IGJlIG1vZGlmaWVkLCBhbHRlcmVkLCBvciBhZGRlZCB0bywgYW5kIGluIHBhcnRpY3VsYXIKdGhlIGRlc2lnbnMgb2YgZ2x5cGhzIG9yIGNoYXJhY3RlcnMgaW4gdGhlIEZvbnRzIG1heSBiZSBtb2RpZmllZCBhbmQKYWRkaXRpb25hbCBnbHlwaHMgb3IgY2hhcmFjdGVycyBtYXkgYmUgYWRkZWQgdG8gdGhlIEZvbnRzLCBvbmx5IGlmIHRoZSBmb250cwphcmUgcmVuYW1lZCB0byBuYW1lcyBub3QgY29udGFpbmluZyBlaXRoZXIgdGhlIHdvcmRzICJCaXRzdHJlYW0iIG9yIHRoZSB3b3JkCiJWZXJhIi4KClRoaXMgTGljZW5zZSBiZWNvbWVzIG51bGwgYW5kIHZvaWQgdG8gdGhlIGV4dGVudCBhcHBsaWNhYmxlIHRvIEZvbnRzIG9yIEZvbnQKU29mdHdhcmUgdGhhdCBoYXMgYmVlbiBtb2RpZmllZCBhbmQgaXMgZGlzdHJpYnV0ZWQgdW5kZXIgdGhlICJCaXRzdHJlYW0KVmVyYSIgbmFtZXMuCgpUaGUgRm9udCBTb2Z0d2FyZSBtYXkgYmUgc29sZCBhcyBwYXJ0IG9mIGEgbGFyZ2VyIHNvZnR3YXJlIHBhY2thZ2UgYnV0IG5vCmNvcHkgb2Ygb25lIG9yIG1vcmUgb2YgdGhlIEZvbnQgU29mdHdhcmUgdHlwZWZhY2VzIG1heSBiZSBzb2xkIGJ5IGl0c2VsZi4KClRIRSBGT05UIFNPRlRXQVJFIElTIFBST1ZJREVEICJBUyBJUyIsIFdJVEhPVVQgV0FSUkFOVFkgT0YgQU5ZIEtJTkQsIEVYUFJFU1MKT1IgSU1QTElFRCwgSU5DTFVESU5HIEJVVCBOT1QgTElNSVRFRCBUTyBBTlkgV0FSUkFOVElFUyBPRiBNRVJDSEFOVEFCSUxJVFksCkZJVE5FU1MgRk9SIEEgUEFSVElDVUxBUiBQVVJQT1NFIEFORCBOT05JTkZSSU5HRU1FTlQgT0YgQ09QWVJJR0hULCBQQVRFTlQsClRSQURFTUFSSywgT1IgT1RIRVIgUklHSFQuIElOIE5PIEVWRU5UIFNIQUxMIEJJVFNUUkVBTSBPUiBUSEUgR05PTUUKRk9VTkRBVElPTiBCRSBMSUFCTEUgRk9SIEFOWSBDTEFJTSwgREFNQUdFUyBPUiBPVEhFUiBMSUFCSUxJVFksIElOQ0xVRElORwpBTlkgR0VORVJBTCwgU1BFQ0lBTCwgSU5ESVJFQ1QsIElOQ0lERU5UQUwsIE9SIENPTlNFUVVFTlRJQUwgREFNQUdFUywKV0hFVEhFUiBJTiBBTiBBQ1RJT04gT0YgQ09OVFJBQ1QsIFRPUlQgT1IgT1RIRVJXSVNFLCBBUklTSU5HIEZST00sIE9VVCBPRgpUSEUgVVNFIE9SIElOQUJJTElUWSBUTyBVU0UgVEhFIEZPTlQgU09GVFdBUkUgT1IgRlJPTSBPVEhFUiBERUFMSU5HUyBJTiBUSEUKRk9OVCBTT0ZUV0FSRS4KCkV4Y2VwdCBhcyBjb250YWluZWQgaW4gdGhpcyBub3RpY2UsIHRoZSBuYW1lcyBvZiBHbm9tZSwgdGhlIEdub21lCkZvdW5kYXRpb24sIGFuZCBCaXRzdHJlYW0gSW5jLiwgc2hhbGwgbm90IGJlIHVzZWQgaW4gYWR2ZXJ0aXNpbmcgb3IKb3RoZXJ3aXNlIHRvIHByb21vdGUgdGhlIHNhbGUsIHVzZSBvciBvdGhlciBkZWFsaW5ncyBpbiB0aGlzIEZvbnQgU29mdHdhcmUKd2l0aG91dCBwcmlvciB3cml0dGVuIGF1dGhvcml6YXRpb24gZnJvbSB0aGUgR25vbWUgRm91bmRhdGlvbiBvciBCaXRzdHJlYW0KSW5jLiwgcmVzcGVjdGl2ZWx5LiBGb3IgZnVydGhlciBpbmZvcm1hdGlvbiwgY29udGFjdDogZm9udHMgYXQgZ25vbWUgZG90Cm9yZy4gCgpBcmV2IEZvbnRzIENvcHlyaWdodAotLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0KCkNvcHlyaWdodCAoYykgMjAwNiBieSBUYXZtam9uZyBCYWguIEFsbCBSaWdodHMgUmVzZXJ2ZWQuCgpQZXJtaXNzaW9uIGlzIGhlcmVieSBncmFudGVkLCBmcmVlIG9mIGNoYXJnZSwgdG8gYW55IHBlcnNvbiBvYnRhaW5pbmcKYSBjb3B5IG9mIHRoZSBmb250cyBhY2NvbXBhbnlpbmcgdGhpcyBsaWNlbnNlICgiRm9udHMiKSBhbmQKYXNzb2NpYXRlZCBkb2N1bWVudGF0aW9uIGZpbGVzICh0aGUgIkZvbnQgU29mdHdhcmUiKSwgdG8gcmVwcm9kdWNlCmFuZCBkaXN0cmlidXRlIHRoZSBtb2RpZmljYXRpb25zIHRvIHRoZSBCaXRzdHJlYW0gVmVyYSBGb250IFNvZnR3YXJlLAppbmNsdWRpbmcgd2l0aG91dCBsaW1pdGF0aW9uIHRoZSByaWdodHMgdG8gdXNlLCBjb3B5LCBtZXJnZSwgcHVibGlzaCwKZGlzdHJpYnV0ZSwgYW5kL29yIHNlbGwgY29waWVzIG9mIHRoZSBGb250IFNvZnR3YXJlLCBhbmQgdG8gcGVybWl0CnBlcnNvbnMgdG8gd2hvbSB0aGUgRm9udCBTb2Z0d2FyZSBpcyBmdXJuaXNoZWQgdG8gZG8gc28sIHN1YmplY3QgdG8KdGhlIGZvbGxvd2luZyBjb25kaXRpb25zOgoKVGhlIGFib3ZlIGNvcHlyaWdodCBhbmQgdHJhZGVtYXJrIG5vdGljZXMgYW5kIHRoaXMgcGVybWlzc2lvbiBub3RpY2UKc2hhbGwgYmUgaW5jbHVkZWQgaW4gYWxsIGNvcGllcyBvZiBvbmUgb3IgbW9yZSBvZiB0aGUgRm9udCBTb2Z0d2FyZQp0eXBlZmFjZXMuCgpUaGUgRm9udCBTb2Z0d2FyZSBtYXkgYmUgbW9kaWZpZWQsIGFsdGVyZWQsIG9yIGFkZGVkIHRvLCBhbmQgaW4KcGFydGljdWxhciB0aGUgZGVzaWducyBvZiBnbHlwaHMgb3IgY2hhcmFjdGVycyBpbiB0aGUgRm9udHMgbWF5IGJlCm1vZGlmaWVkIGFuZCBhZGRpdGlvbmFsIGdseXBocyBvciBjaGFyYWN0ZXJzIG1heSBiZSBhZGRlZCB0byB0aGUKRm9udHMsIG9ubHkgaWYgdGhlIGZvbnRzIGFyZSByZW5hbWVkIHRvIG5hbWVzIG5vdCBjb250YWluaW5nIGVpdGhlcgp0aGUgd29yZHMgIlRhdm1qb25nIEJhaCIgb3IgdGhlIHdvcmQgIkFyZXYiLgoKVGhpcyBMaWNlbnNlIGJlY29tZXMgbnVsbCBhbmQgdm9pZCB0byB0aGUgZXh0ZW50IGFwcGxpY2FibGUgdG8gRm9udHMKb3IgRm9udCBTb2Z0d2FyZSB0aGF0IGhhcyBiZWVuIG1vZGlmaWVkIGFuZCBpcyBkaXN0cmlidXRlZCB1bmRlciB0aGUgCiJUYXZtam9uZyBCYWggQXJldiIgbmFtZXMuCgpUaGUgRm9udCBTb2Z0d2FyZSBtYXkgYmUgc29sZCBhcyBwYXJ0IG9mIGEgbGFyZ2VyIHNvZnR3YXJlIHBhY2thZ2UgYnV0Cm5vIGNvcHkgb2Ygb25lIG9yIG1vcmUgb2YgdGhlIEZvbnQgU29mdHdhcmUgdHlwZWZhY2VzIG1heSBiZSBzb2xkIGJ5Cml0c2VsZi4KClRIRSBGT05UIFNPRlRXQVJFIElTIFBST1ZJREVEICJBUyBJUyIsIFdJVEhPVVQgV0FSUkFOVFkgT0YgQU5ZIEtJTkQsCkVYUFJFU1MgT1IgSU1QTElFRCwgSU5DTFVESU5HIEJVVCBOT1QgTElNSVRFRCBUTyBBTlkgV0FSUkFOVElFUyBPRgpNRVJDSEFOVEFCSUxJVFksIEZJVE5FU1MgRk9SIEEgUEFSVElDVUxBUiBQVVJQT1NFIEFORCBOT05JTkZSSU5HRU1FTlQKT0YgQ09QWVJJR0hULCBQQVRFTlQsIFRSQURFTUFSSywgT1IgT1RIRVIgUklHSFQuIElOIE5PIEVWRU5UIFNIQUxMClRBVk1KT05HIEJBSCBCRSBMSUFCTEUgRk9SIEFOWSBDTEFJTSwgREFNQUdFUyBPUiBPVEhFUiBMSUFCSUxJVFksCklOQ0xVRElORyBBTlkgR0VORVJBTCwgU1BFQ0lBTCwgSU5ESVJFQ1QsIElOQ0lERU5UQUwsIE9SIENPTlNFUVVFTlRJQUwKREFNQUdFUywgV0hFVEhFUiBJTiBBTiBBQ1RJT04gT0YgQ09OVFJBQ1QsIFRPUlQgT1IgT1RIRVJXSVNFLCBBUklTSU5HCkZST00sIE9VVCBPRiBUSEUgVVNFIE9SIElOQUJJTElUWSBUTyBVU0UgVEhFIEZPTlQgU09GVFdBUkUgT1IgRlJPTQpPVEhFUiBERUFMSU5HUyBJTiBUSEUgRk9OVCBTT0ZUV0FSRS4KCkV4Y2VwdCBhcyBjb250YWluZWQgaW4gdGhpcyBub3RpY2UsIHRoZSBuYW1lIG9mIFRhdm1qb25nIEJhaCBzaGFsbCBub3QKYmUgdXNlZCBpbiBhZHZlcnRpc2luZyBvciBvdGhlcndpc2UgdG8gcHJvbW90ZSB0aGUgc2FsZSwgdXNlIG9yIG90aGVyCmRlYWxpbmdzIGluIHRoaXMgRm9udCBTb2Z0d2FyZSB3aXRob3V0IHByaW9yIHdyaXR0ZW4gYXV0aG9yaXphdGlvbgpmcm9tIFRhdm1qb25nIEJhaC4gRm9yIGZ1cnRoZXIgaW5mb3JtYXRpb24sIGNvbnRhY3Q6IHRhdm1qb25nIEAgZnJlZQouIGZyLmh0dHA6Ly9kZWphdnUuc291cmNlZm9yZ2UubmV0L3dpa2kvaW5kZXgucGhwL0xpY2Vuc2UAQwBvAHAAeQByAGkAZwBoAHQAIAAoAGMAKQAgADIAMAAwADMAIABiAHkAIABCAGkAdABzAHQAcgBlAGEAbQAsACAASQBuAGMALgAgAEEAbABsACAAUgBpAGcAaAB0AHMAIABSAGUAcwBlAHIAdgBlAGQALgAKAEMAbwBwAHkAcgBpAGcAaAB0ACAAKABjACkAIAAyADAAMAA2ACAAYgB5ACAAVABhAHYAbQBqAG8AbgBnACAAQgBhAGgALgAgAEEAbABsACAAUgBpAGcAaAB0AHMAIABSAGUAcwBlAHIAdgBlAGQALgAKAEQAZQBqAGEAVgB1ACAAYwBoAGEAbgBnAGUAcwAgAGEAcgBlACAAaQBuACAAcAB1AGIAbABpAGMAIABkAG8AbQBhAGkAbgAKAE0AYQB0AGgAZQBCAGkAbgBnAG8ATQBhAHQAaABCAG8AbwBrAFYAZQByAHMAaQBvAG4AIAAyAC4AMwA3AEYAbwBuAHQAcwAgAGEAcgBlACAAKABjACkAIABCAGkAdABzAHQAcgBlAGEAbQAgACgAcwBlAGUAIABiAGUAbABvAHcAKQAuACAARABlAGoAYQBWAHUAIABjAGgAYQBuAGcAZQBzACAAYQByAGUAIABpAG4AIABwAHUAYgBsAGkAYwAgAGQAbwBtAGEAaQBuAC4AIABHAGwAeQBwAGgAcwAgAGkAbQBwAG8AcgB0AGUAZAAgAGYAcgBvAG0AIABBAHIAZQB2ACAAZgBvAG4AdABzACAAYQByAGUAIAAoAGMAKQAgAFQAYQB2AG0AagB1AG4AZwAgAEIAYQBoACAAKABzAGUAZQAgAGIAZQBsAG8AdwApAAoACgBCAGkAdABzAHQAcgBlAGEAbQAgAFYAZQByAGEAIABGAG8AbgB0AHMAIABDAG8AcAB5AHIAaQBnAGgAdAAKAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAAoACgBDAG8AcAB5AHIAaQBnAGgAdAAgACgAYwApACAAMgAwADAAMwAgAGIAeQAgAEIAaQB0AHMAdAByAGUAYQBtACwAIABJAG4AYwAuACAAQQBsAGwAIABSAGkAZwBoAHQAcwAgAFIAZQBzAGUAcgB2AGUAZAAuACAAQgBpAHQAcwB0AHIAZQBhAG0AIABWAGUAcgBhACAAaQBzAAoAYQAgAHQAcgBhAGQAZQBtAGEAcgBrACAAbwBmACAAQgBpAHQAcwB0AHIAZQBhAG0ALAAgAEkAbgBjAC4ACgAKAFAAZQByAG0AaQBzAHMAaQBvAG4AIABpAHMAIABoAGUAcgBlAGIAeQAgAGcAcgBhAG4AdABlAGQALAAgAGYAcgBlAGUAIABvAGYAIABjAGgAYQByAGcAZQAsACAAdABvACAAYQBuAHkAIABwAGUAcgBzAG8AbgAgAG8AYgB0AGEAaQBuAGkAbgBnACAAYQAgAGMAbwBwAHkACgBvAGYAIAB0AGgAZQAgAGYAbwBuAHQAcwAgAGEAYwBjAG8AbQBwAGEAbgB5AGkAbgBnACAAdABoAGkAcwAgAGwAaQBjAGUAbgBzAGUAIAAoACIARgBvAG4AdABzACIAKQAgAGEAbgBkACAAYQBzAHMAbwBjAGkAYQB0AGUAZAAKAGQAbwBjAHUAbQBlAG4AdABhAHQAaQBvAG4AIABmAGkAbABlAHMAIAAoAHQAaABlACAAIgBGAG8AbgB0ACAAUwBvAGYAdAB3AGEAcgBlACIAKQAsACAAdABvACAAcgBlAHAAcgBvAGQAdQBjAGUAIABhAG4AZAAgAGQAaQBzAHQAcgBpAGIAdQB0AGUAIAB0AGgAZQAKAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUALAAgAGkAbgBjAGwAdQBkAGkAbgBnACAAdwBpAHQAaABvAHUAdAAgAGwAaQBtAGkAdABhAHQAaQBvAG4AIAB0AGgAZQAgAHIAaQBnAGgAdABzACAAdABvACAAdQBzAGUALAAgAGMAbwBwAHkALAAgAG0AZQByAGcAZQAsAAoAcAB1AGIAbABpAHMAaAAsACAAZABpAHMAdAByAGkAYgB1AHQAZQAsACAAYQBuAGQALwBvAHIAIABzAGUAbABsACAAYwBvAHAAaQBlAHMAIABvAGYAIAB0AGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUALAAgAGEAbgBkACAAdABvACAAcABlAHIAbQBpAHQACgBwAGUAcgBzAG8AbgBzACAAdABvACAAdwBoAG8AbQAgAHQAaABlACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAGkAcwAgAGYAdQByAG4AaQBzAGgAZQBkACAAdABvACAAZABvACAAcwBvACwAIABzAHUAYgBqAGUAYwB0ACAAdABvACAAdABoAGUACgBmAG8AbABsAG8AdwBpAG4AZwAgAGMAbwBuAGQAaQB0AGkAbwBuAHMAOgAKAAoAVABoAGUAIABhAGIAbwB2AGUAIABjAG8AcAB5AHIAaQBnAGgAdAAgAGEAbgBkACAAdAByAGEAZABlAG0AYQByAGsAIABuAG8AdABpAGMAZQBzACAAYQBuAGQAIAB0AGgAaQBzACAAcABlAHIAbQBpAHMAcwBpAG8AbgAgAG4AbwB0AGkAYwBlACAAcwBoAGEAbABsAAoAYgBlACAAaQBuAGMAbAB1AGQAZQBkACAAaQBuACAAYQBsAGwAIABjAG8AcABpAGUAcwAgAG8AZgAgAG8AbgBlACAAbwByACAAbQBvAHIAZQAgAG8AZgAgAHQAaABlACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAHQAeQBwAGUAZgBhAGMAZQBzAC4ACgAKAFQAaABlACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAG0AYQB5ACAAYgBlACAAbQBvAGQAaQBmAGkAZQBkACwAIABhAGwAdABlAHIAZQBkACwAIABvAHIAIABhAGQAZABlAGQAIAB0AG8ALAAgAGEAbgBkACAAaQBuACAAcABhAHIAdABpAGMAdQBsAGEAcgAKAHQAaABlACAAZABlAHMAaQBnAG4AcwAgAG8AZgAgAGcAbAB5AHAAaABzACAAbwByACAAYwBoAGEAcgBhAGMAdABlAHIAcwAgAGkAbgAgAHQAaABlACAARgBvAG4AdABzACAAbQBhAHkAIABiAGUAIABtAG8AZABpAGYAaQBlAGQAIABhAG4AZAAKAGEAZABkAGkAdABpAG8AbgBhAGwAIABnAGwAeQBwAGgAcwAgAG8AcgAgAGMAaABhAHIAYQBjAHQAZQByAHMAIABtAGEAeQAgAGIAZQAgAGEAZABkAGUAZAAgAHQAbwAgAHQAaABlACAARgBvAG4AdABzACwAIABvAG4AbAB5ACAAaQBmACAAdABoAGUAIABmAG8AbgB0AHMACgBhAHIAZQAgAHIAZQBuAGEAbQBlAGQAIAB0AG8AIABuAGEAbQBlAHMAIABuAG8AdAAgAGMAbwBuAHQAYQBpAG4AaQBuAGcAIABlAGkAdABoAGUAcgAgAHQAaABlACAAdwBvAHIAZABzACAAIgBCAGkAdABzAHQAcgBlAGEAbQAiACAAbwByACAAdABoAGUAIAB3AG8AcgBkAAoAIgBWAGUAcgBhACIALgAKAAoAVABoAGkAcwAgAEwAaQBjAGUAbgBzAGUAIABiAGUAYwBvAG0AZQBzACAAbgB1AGwAbAAgAGEAbgBkACAAdgBvAGkAZAAgAHQAbwAgAHQAaABlACAAZQB4AHQAZQBuAHQAIABhAHAAcABsAGkAYwBhAGIAbABlACAAdABvACAARgBvAG4AdABzACAAbwByACAARgBvAG4AdAAKAFMAbwBmAHQAdwBhAHIAZQAgAHQAaABhAHQAIABoAGEAcwAgAGIAZQBlAG4AIABtAG8AZABpAGYAaQBlAGQAIABhAG4AZAAgAGkAcwAgAGQAaQBzAHQAcgBpAGIAdQB0AGUAZAAgAHUAbgBkAGUAcgAgAHQAaABlACAAIgBCAGkAdABzAHQAcgBlAGEAbQAKAFYAZQByAGEAIgAgAG4AYQBtAGUAcwAuAAoACgBUAGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIABtAGEAeQAgAGIAZQAgAHMAbwBsAGQAIABhAHMAIABwAGEAcgB0ACAAbwBmACAAYQAgAGwAYQByAGcAZQByACAAcwBvAGYAdAB3AGEAcgBlACAAcABhAGMAawBhAGcAZQAgAGIAdQB0ACAAbgBvAAoAYwBvAHAAeQAgAG8AZgAgAG8AbgBlACAAbwByACAAbQBvAHIAZQAgAG8AZgAgAHQAaABlACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAHQAeQBwAGUAZgBhAGMAZQBzACAAbQBhAHkAIABiAGUAIABzAG8AbABkACAAYgB5ACAAaQB0AHMAZQBsAGYALgAKAAoAVABIAEUAIABGAE8ATgBUACAAUwBPAEYAVABXAEEAUgBFACAASQBTACAAUABSAE8AVgBJAEQARQBEACAAIgBBAFMAIABJAFMAIgAsACAAVwBJAFQASABPAFUAVAAgAFcAQQBSAFIAQQBOAFQAWQAgAE8ARgAgAEEATgBZACAASwBJAE4ARAAsACAARQBYAFAAUgBFAFMAUwAKAE8AUgAgAEkATQBQAEwASQBFAEQALAAgAEkATgBDAEwAVQBEAEkATgBHACAAQgBVAFQAIABOAE8AVAAgAEwASQBNAEkAVABFAEQAIABUAE8AIABBAE4AWQAgAFcAQQBSAFIAQQBOAFQASQBFAFMAIABPAEYAIABNAEUAUgBDAEgAQQBOAFQAQQBCAEkATABJAFQAWQAsAAoARgBJAFQATgBFAFMAUwAgAEYATwBSACAAQQAgAFAAQQBSAFQASQBDAFUATABBAFIAIABQAFUAUgBQAE8AUwBFACAAQQBOAEQAIABOAE8ATgBJAE4ARgBSAEkATgBHAEUATQBFAE4AVAAgAE8ARgAgAEMATwBQAFkAUgBJAEcASABUACwAIABQAEEAVABFAE4AVAAsAAoAVABSAEEARABFAE0AQQBSAEsALAAgAE8AUgAgAE8AVABIAEUAUgAgAFIASQBHAEgAVAAuACAASQBOACAATgBPACAARQBWAEUATgBUACAAUwBIAEEATABMACAAQgBJAFQAUwBUAFIARQBBAE0AIABPAFIAIABUAEgARQAgAEcATgBPAE0ARQAKAEYATwBVAE4ARABBAFQASQBPAE4AIABCAEUAIABMAEkAQQBCAEwARQAgAEYATwBSACAAQQBOAFkAIABDAEwAQQBJAE0ALAAgAEQAQQBNAEEARwBFAFMAIABPAFIAIABPAFQASABFAFIAIABMAEkAQQBCAEkATABJAFQAWQAsACAASQBOAEMATABVAEQASQBOAEcACgBBAE4AWQAgAEcARQBOAEUAUgBBAEwALAAgAFMAUABFAEMASQBBAEwALAAgAEkATgBEAEkAUgBFAEMAVAAsACAASQBOAEMASQBEAEUATgBUAEEATAAsACAATwBSACAAQwBPAE4AUwBFAFEAVQBFAE4AVABJAEEATAAgAEQAQQBNAEEARwBFAFMALAAKAFcASABFAFQASABFAFIAIABJAE4AIABBAE4AIABBAEMAVABJAE8ATgAgAE8ARgAgAEMATwBOAFQAUgBBAEMAVAAsACAAVABPAFIAVAAgAE8AUgAgAE8AVABIAEUAUgBXAEkAUwBFACwAIABBAFIASQBTAEkATgBHACAARgBSAE8ATQAsACAATwBVAFQAIABPAEYACgBUAEgARQAgAFUAUwBFACAATwBSACAASQBOAEEAQgBJAEwASQBUAFkAIABUAE8AIABVAFMARQAgAFQASABFACAARgBPAE4AVAAgAFMATwBGAFQAVwBBAFIARQAgAE8AUgAgAEYAUgBPAE0AIABPAFQASABFAFIAIABEAEUAQQBMAEkATgBHAFMAIABJAE4AIABUAEgARQAKAEYATwBOAFQAIABTAE8ARgBUAFcAQQBSAEUALgAKAAoARQB4AGMAZQBwAHQAIABhAHMAIABjAG8AbgB0AGEAaQBuAGUAZAAgAGkAbgAgAHQAaABpAHMAIABuAG8AdABpAGMAZQAsACAAdABoAGUAIABuAGEAbQBlAHMAIABvAGYAIABHAG4AbwBtAGUALAAgAHQAaABlACAARwBuAG8AbQBlAAoARgBvAHUAbgBkAGEAdABpAG8AbgAsACAAYQBuAGQAIABCAGkAdABzAHQAcgBlAGEAbQAgAEkAbgBjAC4ALAAgAHMAaABhAGwAbAAgAG4AbwB0ACAAYgBlACAAdQBzAGUAZAAgAGkAbgAgAGEAZAB2AGUAcgB0AGkAcwBpAG4AZwAgAG8AcgAKAG8AdABoAGUAcgB3AGkAcwBlACAAdABvACAAcAByAG8AbQBvAHQAZQAgAHQAaABlACAAcwBhAGwAZQAsACAAdQBzAGUAIABvAHIAIABvAHQAaABlAHIAIABkAGUAYQBsAGkAbgBnAHMAIABpAG4AIAB0AGgAaQBzACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAKAHcAaQB0AGgAbwB1AHQAIABwAHIAaQBvAHIAIAB3AHIAaQB0AHQAZQBuACAAYQB1AHQAaABvAHIAaQB6AGEAdABpAG8AbgAgAGYAcgBvAG0AIAB0AGgAZQAgAEcAbgBvAG0AZQAgAEYAbwB1AG4AZABhAHQAaQBvAG4AIABvAHIAIABCAGkAdABzAHQAcgBlAGEAbQAKAEkAbgBjAC4ALAAgAHIAZQBzAHAAZQBjAHQAaQB2AGUAbAB5AC4AIABGAG8AcgAgAGYAdQByAHQAaABlAHIAIABpAG4AZgBvAHIAbQBhAHQAaQBvAG4ALAAgAGMAbwBuAHQAYQBjAHQAOgAgAGYAbwBuAHQAcwAgAGEAdAAgAGcAbgBvAG0AZQAgAGQAbwB0AAoAbwByAGcALgAgAAoACgBBAHIAZQB2ACAARgBvAG4AdABzACAAQwBvAHAAeQByAGkAZwBoAHQACgAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAtAC0ALQAKAAoAQwBvAHAAeQByAGkAZwBoAHQAIAAoAGMAKQAgADIAMAAwADYAIABiAHkAIABUAGEAdgBtAGoAbwBuAGcAIABCAGEAaAAuACAAQQBsAGwAIABSAGkAZwBoAHQAcwAgAFIAZQBzAGUAcgB2AGUAZAAuAAoACgBQAGUAcgBtAGkAcwBzAGkAbwBuACAAaQBzACAAaABlAHIAZQBiAHkAIABnAHIAYQBuAHQAZQBkACwAIABmAHIAZQBlACAAbwBmACAAYwBoAGEAcgBnAGUALAAgAHQAbwAgAGEAbgB5ACAAcABlAHIAcwBvAG4AIABvAGIAdABhAGkAbgBpAG4AZwAKAGEAIABjAG8AcAB5ACAAbwBmACAAdABoAGUAIABmAG8AbgB0AHMAIABhAGMAYwBvAG0AcABhAG4AeQBpAG4AZwAgAHQAaABpAHMAIABsAGkAYwBlAG4AcwBlACAAKAAiAEYAbwBuAHQAcwAiACkAIABhAG4AZAAKAGEAcwBzAG8AYwBpAGEAdABlAGQAIABkAG8AYwB1AG0AZQBuAHQAYQB0AGkAbwBuACAAZgBpAGwAZQBzACAAKAB0AGgAZQAgACIARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAiACkALAAgAHQAbwAgAHIAZQBwAHIAbwBkAHUAYwBlAAoAYQBuAGQAIABkAGkAcwB0AHIAaQBiAHUAdABlACAAdABoAGUAIABtAG8AZABpAGYAaQBjAGEAdABpAG8AbgBzACAAdABvACAAdABoAGUAIABCAGkAdABzAHQAcgBlAGEAbQAgAFYAZQByAGEAIABGAG8AbgB0ACAAUwBvAGYAdAB3AGEAcgBlACwACgBpAG4AYwBsAHUAZABpAG4AZwAgAHcAaQB0AGgAbwB1AHQAIABsAGkAbQBpAHQAYQB0AGkAbwBuACAAdABoAGUAIAByAGkAZwBoAHQAcwAgAHQAbwAgAHUAcwBlACwAIABjAG8AcAB5ACwAIABtAGUAcgBnAGUALAAgAHAAdQBiAGwAaQBzAGgALAAKAGQAaQBzAHQAcgBpAGIAdQB0AGUALAAgAGEAbgBkAC8AbwByACAAcwBlAGwAbAAgAGMAbwBwAGkAZQBzACAAbwBmACAAdABoAGUAIABGAG8AbgB0ACAAUwBvAGYAdAB3AGEAcgBlACwAIABhAG4AZAAgAHQAbwAgAHAAZQByAG0AaQB0AAoAcABlAHIAcwBvAG4AcwAgAHQAbwAgAHcAaABvAG0AIAB0AGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIABpAHMAIABmAHUAcgBuAGkAcwBoAGUAZAAgAHQAbwAgAGQAbwAgAHMAbwAsACAAcwB1AGIAagBlAGMAdAAgAHQAbwAKAHQAaABlACAAZgBvAGwAbABvAHcAaQBuAGcAIABjAG8AbgBkAGkAdABpAG8AbgBzADoACgAKAFQAaABlACAAYQBiAG8AdgBlACAAYwBvAHAAeQByAGkAZwBoAHQAIABhAG4AZAAgAHQAcgBhAGQAZQBtAGEAcgBrACAAbgBvAHQAaQBjAGUAcwAgAGEAbgBkACAAdABoAGkAcwAgAHAAZQByAG0AaQBzAHMAaQBvAG4AIABuAG8AdABpAGMAZQAKAHMAaABhAGwAbAAgAGIAZQAgAGkAbgBjAGwAdQBkAGUAZAAgAGkAbgAgAGEAbABsACAAYwBvAHAAaQBlAHMAIABvAGYAIABvAG4AZQAgAG8AcgAgAG0AbwByAGUAIABvAGYAIAB0AGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUACgB0AHkAcABlAGYAYQBjAGUAcwAuAAoACgBUAGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIABtAGEAeQAgAGIAZQAgAG0AbwBkAGkAZgBpAGUAZAAsACAAYQBsAHQAZQByAGUAZAAsACAAbwByACAAYQBkAGQAZQBkACAAdABvACwAIABhAG4AZAAgAGkAbgAKAHAAYQByAHQAaQBjAHUAbABhAHIAIAB0AGgAZQAgAGQAZQBzAGkAZwBuAHMAIABvAGYAIABnAGwAeQBwAGgAcwAgAG8AcgAgAGMAaABhAHIAYQBjAHQAZQByAHMAIABpAG4AIAB0AGgAZQAgAEYAbwBuAHQAcwAgAG0AYQB5ACAAYgBlAAoAbQBvAGQAaQBmAGkAZQBkACAAYQBuAGQAIABhAGQAZABpAHQAaQBvAG4AYQBsACAAZwBsAHkAcABoAHMAIABvAHIAIABjAGgAYQByAGEAYwB0AGUAcgBzACAAbQBhAHkAIABiAGUAIABhAGQAZABlAGQAIAB0AG8AIAB0AGgAZQAKAEYAbwBuAHQAcwAsACAAbwBuAGwAeQAgAGkAZgAgAHQAaABlACAAZgBvAG4AdABzACAAYQByAGUAIAByAGUAbgBhAG0AZQBkACAAdABvACAAbgBhAG0AZQBzACAAbgBvAHQAIABjAG8AbgB0AGEAaQBuAGkAbgBnACAAZQBpAHQAaABlAHIACgB0AGgAZQAgAHcAbwByAGQAcwAgACIAVABhAHYAbQBqAG8AbgBnACAAQgBhAGgAIgAgAG8AcgAgAHQAaABlACAAdwBvAHIAZAAgACIAQQByAGUAdgAiAC4ACgAKAFQAaABpAHMAIABMAGkAYwBlAG4AcwBlACAAYgBlAGMAbwBtAGUAcwAgAG4AdQBsAGwAIABhAG4AZAAgAHYAbwBpAGQAIAB0AG8AIAB0AGgAZQAgAGUAeAB0AGUAbgB0ACAAYQBwAHAAbABpAGMAYQBiAGwAZQAgAHQAbwAgAEYAbwBuAHQAcwAKAG8AcgAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIAB0AGgAYQB0ACAAaABhAHMAIABiAGUAZQBuACAAbQBvAGQAaQBmAGkAZQBkACAAYQBuAGQAIABpAHMAIABkAGkAcwB0AHIAaQBiAHUAdABlAGQAIAB1AG4AZABlAHIAIAB0AGgAZQAgAAoAIgBUAGEAdgBtAGoAbwBuAGcAIABCAGEAaAAgAEEAcgBlAHYAIgAgAG4AYQBtAGUAcwAuAAoACgBUAGgAZQAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIABtAGEAeQAgAGIAZQAgAHMAbwBsAGQAIABhAHMAIABwAGEAcgB0ACAAbwBmACAAYQAgAGwAYQByAGcAZQByACAAcwBvAGYAdAB3AGEAcgBlACAAcABhAGMAawBhAGcAZQAgAGIAdQB0AAoAbgBvACAAYwBvAHAAeQAgAG8AZgAgAG8AbgBlACAAbwByACAAbQBvAHIAZQAgAG8AZgAgAHQAaABlACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAHQAeQBwAGUAZgBhAGMAZQBzACAAbQBhAHkAIABiAGUAIABzAG8AbABkACAAYgB5AAoAaQB0AHMAZQBsAGYALgAKAAoAVABIAEUAIABGAE8ATgBUACAAUwBPAEYAVABXAEEAUgBFACAASQBTACAAUABSAE8AVgBJAEQARQBEACAAIgBBAFMAIABJAFMAIgAsACAAVwBJAFQASABPAFUAVAAgAFcAQQBSAFIAQQBOAFQAWQAgAE8ARgAgAEEATgBZACAASwBJAE4ARAAsAAoARQBYAFAAUgBFAFMAUwAgAE8AUgAgAEkATQBQAEwASQBFAEQALAAgAEkATgBDAEwAVQBEAEkATgBHACAAQgBVAFQAIABOAE8AVAAgAEwASQBNAEkAVABFAEQAIABUAE8AIABBAE4AWQAgAFcAQQBSAFIAQQBOAFQASQBFAFMAIABPAEYACgBNAEUAUgBDAEgAQQBOAFQAQQBCAEkATABJAFQAWQAsACAARgBJAFQATgBFAFMAUwAgAEYATwBSACAAQQAgAFAAQQBSAFQASQBDAFUATABBAFIAIABQAFUAUgBQAE8AUwBFACAAQQBOAEQAIABOAE8ATgBJAE4ARgBSAEkATgBHAEUATQBFAE4AVAAKAE8ARgAgAEMATwBQAFkAUgBJAEcASABUACwAIABQAEEAVABFAE4AVAAsACAAVABSAEEARABFAE0AQQBSAEsALAAgAE8AUgAgAE8AVABIAEUAUgAgAFIASQBHAEgAVAAuACAASQBOACAATgBPACAARQBWAEUATgBUACAAUwBIAEEATABMAAoAVABBAFYATQBKAE8ATgBHACAAQgBBAEgAIABCAEUAIABMAEkAQQBCAEwARQAgAEYATwBSACAAQQBOAFkAIABDAEwAQQBJAE0ALAAgAEQAQQBNAEEARwBFAFMAIABPAFIAIABPAFQASABFAFIAIABMAEkAQQBCAEkATABJAFQAWQAsAAoASQBOAEMATABVAEQASQBOAEcAIABBAE4AWQAgAEcARQBOAEUAUgBBAEwALAAgAFMAUABFAEMASQBBAEwALAAgAEkATgBEAEkAUgBFAEMAVAAsACAASQBOAEMASQBEAEUATgBUAEEATAAsACAATwBSACAAQwBPAE4AUwBFAFEAVQBFAE4AVABJAEEATAAKAEQAQQBNAEEARwBFAFMALAAgAFcASABFAFQASABFAFIAIABJAE4AIABBAE4AIABBAEMAVABJAE8ATgAgAE8ARgAgAEMATwBOAFQAUgBBAEMAVAAsACAAVABPAFIAVAAgAE8AUgAgAE8AVABIAEUAUgBXAEkAUwBFACwAIABBAFIASQBTAEkATgBHAAoARgBSAE8ATQAsACAATwBVAFQAIABPAEYAIABUAEgARQAgAFUAUwBFACAATwBSACAASQBOAEEAQgBJAEwASQBUAFkAIABUAE8AIABVAFMARQAgAFQASABFACAARgBPAE4AVAAgAFMATwBGAFQAVwBBAFIARQAgAE8AUgAgAEYAUgBPAE0ACgBPAFQASABFAFIAIABEAEUAQQBMAEkATgBHAFMAIABJAE4AIABUAEgARQAgAEYATwBOAFQAIABTAE8ARgBUAFcAQQBSAEUALgAKAAoARQB4AGMAZQBwAHQAIABhAHMAIABjAG8AbgB0AGEAaQBuAGUAZAAgAGkAbgAgAHQAaABpAHMAIABuAG8AdABpAGMAZQAsACAAdABoAGUAIABuAGEAbQBlACAAbwBmACAAVABhAHYAbQBqAG8AbgBnACAAQgBhAGgAIABzAGgAYQBsAGwAIABuAG8AdAAKAGIAZQAgAHUAcwBlAGQAIABpAG4AIABhAGQAdgBlAHIAdABpAHMAaQBuAGcAIABvAHIAIABvAHQAaABlAHIAdwBpAHMAZQAgAHQAbwAgAHAAcgBvAG0AbwB0AGUAIAB0AGgAZQAgAHMAYQBsAGUALAAgAHUAcwBlACAAbwByACAAbwB0AGgAZQByAAoAZABlAGEAbABpAG4AZwBzACAAaQBuACAAdABoAGkAcwAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIAB3AGkAdABoAG8AdQB0ACAAcAByAGkAbwByACAAdwByAGkAdAB0AGUAbgAgAGEAdQB0AGgAbwByAGkAegBhAHQAaQBvAG4ACgBmAHIAbwBtACAAVABhAHYAbQBqAG8AbgBnACAAQgBhAGgALgAgAEYAbwByACAAZgB1AHIAdABoAGUAcgAgAGkAbgBmAG8AcgBtAGEAdABpAG8AbgAsACAAYwBvAG4AdABhAGMAdAA6ACAAdABhAHYAbQBqAG8AbgBnACAAQAAgAGYAcgBlAGUACgAuACAAZgByAC4AaAB0AHQAcAA6AC8ALwBkAGUAagBhAHYAdQAuAHMAbwB1AHIAYwBlAGYAbwByAGcAZQAuAG4AZQB0AC8AdwBpAGsAaQAvAGkAbgBkAGUAeAAuAHAAaABwAC8ATABpAGMAZQBuAHMAZQAAAwAAAAAAAP9+AFoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIACAAC//8AAwABAAAADAAAAAAAAAACAAEAAwAFAAEAAAABAAAACgAcAB4AAURGTFQACAAEAAAAAP//AAAAAAAAAAEAAAAKAJIAlAAUREZMVAB6YXJhYgCEYXJtbgCEYnJhaQCEY2FucwCEY2hlcgCEY3lybACEZ2VvcgCEZ3JlawCEaGFuaQCEaGVicgCEa2FuYQCEbGFvIACEbGF0bgCEbWF0aACEbmtvIACEb2dhbQCEcnVucgCEdGZuZwCEdGhhaQCEAAQAAAAA//8AAAAAAAAAAAAAAAAAAQAAAAoA4ADoAFAAPAwAB90AAAAAAoIAAARgAAAF1QAAAAAAAARgAAAAAAAAAAAAAAAAAAAEYAAAAAAAAAFoAAAEYAAAAFUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ4AAAJ2AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABaAAABDgAAAFoAAABaAAABDgAAAAAAAAAAAAABDgAAAFoAAABaAAABDgAAAFoAAABaAAAAWgAAAXIAAABaAAAAWgAAAjgAAPuPAAAAPAAAAAAAAAAAACgACgAKAAAAAAABAAAAAA==';

// Embedded glyphs make pi/subscripts independent of PDF-viewer font substitution.
function pdfMathWidth(doc, text) {
  let width = 0;
  for (const ch of String(text)) {
    doc.setFont('π₁₂'.includes(ch) ? 'MatheBingoMath' : 'helvetica', 'π₁₂'.includes(ch) ? 'normal' : 'bold');
    width += doc.getTextWidth(ch);
  }
  doc.setFont('helvetica', 'bold');
  return width;
}

function pdfMathText(doc, text, x, y, centered = false) {
  let tx = centered ? x - pdfMathWidth(doc, text) / 2 : x;
  for (const ch of String(text)) {
    doc.setFont('π₁₂'.includes(ch) ? 'MatheBingoMath' : 'helvetica', 'π₁₂'.includes(ch) ? 'normal' : 'bold');
    const glyph = ch;
    doc.text(glyph, tx, y);
    tx += doc.getTextWidth(glyph);
  }
  doc.setFont('helvetica', 'bold');
}

function drawFunctionGraphOnPdf(doc, entry, x, y, w, h, params) {
  const plotWidth = 520;
  const g = graphLayout(entry, plotWidth, 520, params);
  const axes = graphAxisModel(entry, g);
  // Preserve square units when fitting the plot into rectangular PDF cells.
  const scale = Math.min(w / plotWidth, h / 520);
  const sx = v => x + (w - plotWidth * scale) / 2 + v * scale;
  const sy = v => y + (h - 520 * scale) / 2 + v * scale;
  doc.setLineWidth(0.08);doc.setDrawColor(226,232,240);
  g.xTicks.forEach(v => doc.line(sx(g.sx(v)),sy(g.top),sx(g.sx(v)),sy(g.bottom)));
  g.yTicks.forEach(v => doc.line(sx(g.left),sy(g.sy(v)),sx(g.right),sy(g.sy(v))));
  doc.setLineWidth(0.18);doc.setDrawColor(17,24,39);
  doc.line(sx(g.left),sy(g.sy(0)),sx(g.right),sy(g.sy(0)));
  doc.line(sx(g.sx(0)),sy(g.top),sx(g.sx(0)),sy(g.bottom));
  doc.setFont('helvetica','bold');doc.setTextColor(15,23,42);
  doc.setFontSize(14 * scale * 72 / 25.4);
  g.xTicks.forEach(v => doc.line(sx(g.sx(v)),sy(g.sy(0)-4),sx(g.sx(v)),sy(g.sy(0)+4)));
  g.yTicks.forEach(v => doc.line(sx(g.sx(0)-4),sy(g.sy(v)),sx(g.sx(0)+4),sy(g.sy(v))));
  axes.xLabels.forEach(([v,tx,ty]) => doc.text(String(v),sx(tx),sy(ty),{align:'center'}));
  axes.yLabels.forEach(([v,tx,ty]) => doc.text(String(v),sx(tx),sy(ty),{align:'right'}));
  doc.setFillColor(17,24,39);
  axes.arrows.forEach(([a,b,c]) => doc.triangle(sx(a[0]),sy(a[1]),sx(b[0]),sy(b[1]),sx(c[0]),sy(c[1]),'F'));
  doc.text('x',sx(axes.xName[0]),sy(axes.xName[1]),{align:'center'});doc.text('y',sx(axes.yName[0]),sy(axes.yName[1]),{align:'center'});
  doc.setFontSize(Math.min(6.5,w/12));
  doc.text(`Punkte: ${g.points.map(([px,py])=>`(${px}|${py})`).join('; ')}`,sx(plotWidth/2),sy(57),{align:'center'});
  doc.setDrawColor(79,70,229);doc.setFillColor(79,70,229);doc.setLineWidth(0.23);
  for(const segment of g.segments) for(let i=1;i<segment.length;i++) doc.line(sx(segment[i-1][0]),sy(segment[i-1][1]),sx(segment[i][0]),sy(segment[i][1]));
  const markerSize = 4 * scale;
  doc.setDrawColor(0,0,0);doc.setLineWidth(2 * scale);
  g.points.forEach(([px,py])=>{
    const cx = sx(g.sx(px)), cy = sy(g.sy(py));
    doc.line(cx-markerSize,cy-markerSize,cx+markerSize,cy+markerSize);
    doc.line(cx-markerSize,cy+markerSize,cx+markerSize,cy-markerSize);
  });
}

function drawGeometryFigureOnPdf(doc, entry, x, y, w, h) {
  const m = geometryFigureModel(entry);
  // Equal scale preserves circles, squares and angle markers in every cell.
  const scale = Math.min(w/520,h/360), ox=x+(w-520*scale)/2, oy=y+(h-360*scale)/2;
  const sx=v=>ox+v*scale, sy=v=>oy+v*scale;
  doc.setDrawColor(51,65,85);doc.setFillColor(238,246,255);doc.setLineWidth(0.25);
  for(const p of m.polygons) doc.lines(p.slice(1).map((q,i)=>[(q[0]-p[i][0])*scale,(q[1]-p[i][1])*scale]),sx(p[0][0]),sy(p[0][1]),[1,1],'FD',true);
  m.circles.forEach(([cx,cy,r])=>doc.circle(sx(cx),sy(cy),r*scale,'FD'));
  doc.setDrawColor(79,70,229);doc.setLineWidth(0.17);
  m.lines.forEach(([a,b])=>doc.line(sx(a[0]),sy(a[1]),sx(b[0]),sy(b[1])));
  doc.setFont('helvetica','bold');doc.setTextColor(15,23,42);
  m.texts.forEach(([tx,ty,text],i)=>{doc.setFontSize(Math.max(6, (i<2?18:23)*scale*72/25.4));doc.text(text,sx(tx),sy(ty),{align:'center'});});
}

export { describeBingoSettings } from './paper-settings.js';

function drawFreeInstructions(doc, set, y) {
  function paragraph(text, size, bold = false, gap = 5) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, 168);
    const leading = size * 0.46;
    for (const line of lines) {
      doc.text(line, 20, y);
      y += leading;
    }
    y += gap;
  }
  const start = paperStartCode(set);
  paragraph('So starten Sie mit diesen Karten', 15, true, 2);
  paragraph(start ? '„Ich habe schon Karten“ öffnen und einen der beiden Wege wählen.' : 'In Mathe-Bingo „Ich habe schon Karten“ wählen.', 12);
  paragraph(start ? 'A   Spielcode laden' : 'Spielcode laden', 14, true, 2);
  paragraph('Nur diesen Spielcode eingeben. Die Bindestriche dürfen entfallen.', 11, false, 4);
  // Keep the four-character groups intact, even for a 128-byte custom seed.
  const code = set.paperCode;
  const size = code.length <= 31 ? 23 : code.length <= 39 ? 19 : 12;
  const lines = size === 12 ? code.match(/.{1,60}/g) : [code];
  const height = size * 0.46 * lines.length + 9;
  doc.setDrawColor(71, 85, 105);
  doc.roundedRect(20, y - 3, 170, height, 2, 2);
  doc.setDrawColor(203, 213, 225);
  doc.setFont('courier', 'bold');
  doc.setFontSize(size);
  lines.forEach((line, i) => doc.text(line, 105, y + 1 + (i + 0.76) * size * 0.46, { align: 'center' }));
  y += height + 5;
  paragraph(start ? 'B   Einstellungen und Startcode' : 'Freie Einstellungen', 14, true, 2);
  if (start) paragraph('„Einstellungen und Startcode“ wählen. Freie Einstellungen wie folgt eintragen.', 11, false, 2);
  paragraph(describeBingoSettings(set), 11, false, 3);
  if (start) {
    paragraph(`Startcode    ${start}`, 16, true, 2);
    paragraph('„Karten prüfen“ wählen. Nur bei gleichem Kartenabgleich übernehmen.', 11);
  }
  paragraph(`Kartenabgleich (kein Ladecode)    ${set.comparisonCode}`, 13, true, 2);
  paragraph('Mit dem Aufdruck auf den Karten vergleichen. Bei Übereinstimmung „Mit diesem Satz spielen“ wählen.', 11);
  paragraph('Regeln und Kartenauswahl', 13, true, 2);
  paragraph(`${start ? 'Beide Wege laden' : 'Der Spielcode lädt'} alle Karten mit den Standardregeln. Für den Sieg braucht man drei vollständige Muster aus Zeilen, Spalten und Diagonalen. Eigene Regeln und Kartenauswahl vor dem Start einstellen oder aus der Satzdatei übernehmen.`, 11);
}

function drawCoverOnPdf(doc, set, activeSetLabel) {
  const free = isFreePaperCode(set.paperCode);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('Mathe-Bingo - Kartensatz', 20, 24);
  doc.setFontSize(12);
  const titleLines = doc.splitTextToSize(free ? activeSetLabel.replace(/\s+/g, ' ').trim() : activeSetLabel, 170);
  const headerOffset = (titleLines.length - 1) * 6;
  titleLines.forEach((line, index) => {
    let x = 20;
    const y = 36 + index * 6;
    for (const part of line.split(/(→)/)) {
      const width = doc.getTextWidth(part);
      if (part === '→') {
        // Draw the arrow as lines because the built-in PDF fonts lack it.
        doc.setDrawColor(30, 41, 59);
        doc.setLineWidth(0.25);
        doc.line(x, y - 1.2, x + width, y - 1.2);
        doc.lines([[-0.8, -0.7], [0.8, 0.7], [-0.8, 0.7]], x + width, y - 1.2);
      } else {
        doc.text(part, x, y);
      }
      x += width;
    }
  });
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(20, 44 + headerOffset, 190, 44 + headerOffset);
  if (free) {
    drawFreeInstructions(doc, set, 59 + headerOffset);
    drawCoverFooter(doc);
    return;
  }
  doc.setFontSize(14);
  doc.text('So starten Sie mit diesen Karten', 20, 59 + headerOffset);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(set.paperCode ? 'Diesen Spielcode eingeben:' : 'Satzdatei auswählen (Datei digital mitgeben):', 20, 73 + headerOffset);
  doc.setFont('courier', 'bold');
  doc.setFontSize(set.paperCode ? 22 : 11);
  doc.text(set.paperCode || `mathe-bingo_${set.comparisonCode}.bingo.json`, 20, 87 + headerOffset);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const instructions = set.paperCode ? [
    '1. Die Mathe-Bingo-App öffnen.',
    '2. Bei „Diesen Spielcode eingeben“ den Code oben eingeben und laden.',
    '3. Kartenabgleich unten mit den Karten vergleichen. Ausgeteilte Karten und Regeln prüfen. Dann „Mit diesem Satz Runde starten“ wählen.'
  ] : [
    '1. Die Mathe-Bingo-App öffnen. „Freien Satz aus Satzdatei laden“ wählen.',
    '2. Die oben benannte Datei auswählen. Vorschau, Regeln und aktive Karten prüfen, dann „Diesen Satz übernehmen“ wählen.',
    '3. Kartenabgleich unten mit den Karten vergleichen und die Runde starten.'
  ];
  let y = 104 + headerOffset;
  for (const instruction of instructions) {
    const lines = doc.splitTextToSize(instruction, 170);
    doc.text(lines, 20, y);
    y += lines.length * 5 + 5;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Kartenabgleich (kein Ladecode): ${set.comparisonCode}`, 20, y + 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const note = set.paperCode ? 'Der Spielcode lädt alle Karten mit Standardregeln: Zeilen, Spalten und Diagonalen; 3 Muster zum Sieg. Eigene Regeln und Kartenauswahl vor dem Start ändern oder als Satzdatei mitgeben.' : 'Die Satzdatei übernimmt Karten, Regeln und aktive Kartenauswahl. Eine Abgleichangabe allein kann keinen Satz laden. Papierkarten ohne die zugehörige Datei genügen bei freien Sätzen nicht.';
  const noteLines = doc.splitTextToSize(note, 170);
  doc.text(noteLines, 20, y + 13);
  if (!set.paperCode) {
    const reserveY = y + 23 + noteLines.length * 4.5;
    doc.setFont('helvetica', 'bold');
    doc.text('Alternative: vollständigen Ladecode nur digital kopieren, nicht abtippen', 20, reserveY);
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.text(doc.splitTextToSize(set.longCode, 170), 20, reserveY + 8, { lineHeightFactor: 1.3 });
  }
  drawCoverFooter(doc);
}

function drawCoverFooter(doc) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Deckblatt zum Aufbewahren. Die folgenden Seiten enthalten die Spielkarten.', 20, 279);
}

function drawCardOnPdf(doc, card, pageSlot, set) {
  const pdfParams = set.params;
  const pdfModeDef = GAME_MODES[set.mode];
  const graphCard = card.entries.some(entry => entry.kind === 'graph' || entry.kind === 'geometryFigure');
  const functionGraphCard = card.entries.some(entry => entry.kind === 'graph');
  const compactCard = !graphCard && pdfParams.grid <= 3;
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = graphCard ? 5 : compactCard ? 6 : 10;
  const gapX = compactCard ? 5 : 0;
  const gapY = graphCard ? 4 : compactCard ? 5 : 8;
  const pageMarginY = graphCard ? 6 : compactCard ? 6 : 9;
  const slotHeight = functionGraphCard ? pageHeight - pageMarginY * 2 : (pageHeight - pageMarginY * 2 - gapY) / 2;
  const cardW = compactCard ? (pageWidth - marginX * 2 - gapX) / 2 : pageWidth - marginX * 2;
  const slotCol = compactCard ? Math.floor(pageSlot / 2) : 0;
  const slotRow = compactCard ? pageSlot % 2 : pageSlot;
  const cardX = marginX + slotCol * (cardW + gapX);
  const cardY = pageMarginY + slotRow * (slotHeight + gapY);
  doc.setFont('courier', 'normal');
  doc.setFontSize(6.5);
  const headerH = 19;
  const footerH = graphCard ? 3 : compactCard ? 5 : 7;
  const innerPad = graphCard ? 2 : compactCard ? 3 : 4;
  const gridW = cardW - innerPad * 2;
  const gridH = slotHeight - headerH - footerH - innerPad * 2;
  const cellW = gridW / pdfParams.grid;
  const cellH = gridH / pdfParams.grid;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX, cardY, cardW, slotHeight, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(49, 46, 129);
  doc.setFontSize(graphCard ? 7.2 : compactCard ? 8.4 : 10.5);
  doc.text(`Mathe-Bingo #${card.id}`, cardX + 5, cardY + (graphCard ? 5.8 : 7));
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(6.5);
  doc.text(`${pdfModeDef.label} | ${pdfParams.grid}x${pdfParams.grid} | ${pdfParams.cards} Karten`, cardX + 5, cardY + 10.5);

  const startX = cardX + innerPad;
  const startY = cardY + headerH + innerPad;
  for (let row = 0; row < pdfParams.grid; row++) {
    for (let col = 0; col < pdfParams.grid; col++) {
      const idx = row * pdfParams.grid + col;
      const entry = card.entries[idx];
      const x = startX + col * cellW;
      const y = startY + row * cellH;
      doc.setLineWidth(graphCard ? 0.12 : 0.2);
      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(248, 250, 252);
      doc.rect(x, y, cellW, cellH, 'FD');
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      const base = Math.min(compactCard ? 9.2 : 11.5, Math.max(compactCard ? 5.2 : 6.4, 12 - Math.max(0, String(entry.label).length - 8) * 0.18));
      doc.setFontSize(base);
      if (entry.kind === 'graph') {
        drawFunctionGraphOnPdf(doc, entry, x + 0.8, y + 0.8, cellW - 1.6, cellH - 1.6, pdfParams);
      } else if (entry.kind === 'geometryFigure') {
        drawGeometryFigureOnPdf(doc, entry, x + 1.2, y + 1.2, cellW - 2.4, cellH - 2.4);
      } else if (entry.kind === 'fraction' && entry.den !== 1) {
        const cx = x + cellW / 2;
        const cy = y + cellH / 2;
        const mixedParts = entry.mixed ? splitMixedFraction(entry.num, entry.den) : { whole: 0, num: entry.num, den: entry.den };
        const wholeText = mixedParts.whole ? String(mixedParts.whole) : '';
        if (wholeText && !mixedParts.num) {
          doc.text(wholeText, cx - doc.getTextWidth(wholeText) / 2, cy + base * 0.18);
          continue;
        }
        const num = String(mixedParts.num), den = String(mixedParts.den);
        const fracW = Math.max(doc.getTextWidth(num), doc.getTextWidth(den)) + 3;
        const wholeW = wholeText ? doc.getTextWidth(wholeText) + 2 : 0;
        const fracCx = cx + wholeW / 2;
        if (wholeText) doc.text(wholeText, cx - wholeW / 2 - doc.getTextWidth(wholeText) / 2, cy + base * 0.18);
        const lineW = Math.min(cellW * 0.34, Math.max(5, fracW));
        doc.line(fracCx - lineW / 2, cy, fracCx + lineW / 2, cy);
        doc.text(num, fracCx - doc.getTextWidth(num) / 2, cy - 1.3);
        doc.text(den, fracCx - doc.getTextWidth(den) / 2, cy + base * 0.45 + 1);
      } else {
        let size = base, lines, lineH;
        do {
          doc.setFontSize(size); lines = [''];
          for(const word of String(entry.label).split(/\s+/)) {
            const i=lines.length-1, next=lines[i] ? `${lines[i]} ${word}` : word;
            if(lines[i] && pdfMathWidth(doc,next)>cellW-3) lines.push(word); else lines[i]=next;
          }
          lineH = size*0.42+0.7;
          if(lines.length*lineH<=cellH-3 && lines.every(line=>pdfMathWidth(doc,line)<=cellW-3)) break;
          size -= 0.2;
        } while(size>=3.5);
        if(size<3.5) throw new Error('Diese Kartenantwort ist im gewählten Raster nicht lesbar. Bitte ein kleineres Raster wählen.');
        let textY = y+(cellH-(lines.length-1)*lineH)/2+size*0.16;
        lines.forEach(line=>{pdfMathText(doc,line,x+cellW/2,textY,true);textY+=lineH;});
      }
    }
  }
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(6);
  doc.text(`Karte ${card.id} | Abgleich ${set.comparisonCode}`, cardX + 5, cardY + slotHeight - 3);
}

export function createBingoPdf({ activeCardSet, cards, activeSetLabel }) {
  if (!cards.length || !activeCardSet) {
    throw new Error('Erstelle zuerst Bingo-Karten, bevor du das PDF exportierst.');
  }
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.addFileToVFS('MatheBingoMath.ttf', PDF_MATH_FONT);
  doc.addFont('MatheBingoMath.ttf', 'MatheBingoMath', 'normal');
  drawCoverOnPdf(doc, activeCardSet, activeSetLabel);
  const { grid, cards: count } = activeCardSet.params;
  const entries = cards[0].entries;
  const slotsPerPage = entries.some(entry => entry.kind === 'graph') ? 1
    : entries.some(entry => entry.kind === 'geometryFigure') || grid > 3 ? 2 : 4;
  for (const [index, card] of cards.entries()) {
    if (index % slotsPerPage === 0) doc.addPage();
    drawCardOnPdf(doc, card, index % slotsPerPage, activeCardSet);
  }
  const filename = `mathe-bingo_1.4_Abgleich_${activeCardSet.comparisonCode}_${grid}x${grid}_${count}-karten.pdf`;
  return { doc, filename };
}

export function exportBingoPdf(settings) {
  const { doc, filename } = createBingoPdf(settings);
  doc.save(filename);
}

export function createBlankBingoPdf({ grid, count }) {
  if (![3, 4, 5].includes(grid)) throw new Error('Wähle ein Raster mit 3×3, 4×4 oder 5×5 Feldern.');
  if (!Number.isInteger(count) || count < 1 || count > 300) throw new Error('Wähle 1 bis 300 Leerkarten.');

  // Zwei Spalten, im Hochformat zwei Kartenreihen und im Querformat eine.
  const compact = grid === 3;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: compact ? 'portrait' : 'landscape' });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const slots = compact ? 4 : 2;
  const cardWidth = width / 2;
  const cardHeight = compact ? height / 2 : height;
  const margin = 12.5;
  const side = cardWidth - 2 * margin;
  const scale = compact ? 1 : 1.35;

  for (let index = 0; index < count; index++) {
    const slot = index % slots;
    if (slot === 0) {
      if (index > 0) doc.addPage();
      doc.setLineWidth(0.2).setLineDashPattern([2, 1.5], 0);
      doc.line(cardWidth, margin, cardWidth, height - margin);
      if (compact) doc.line(margin, cardHeight, width - margin, cardHeight);
      doc.setLineDashPattern([], 0);
    }

    const x = (slot % 2) * cardWidth + margin;
    const y = Math.floor(slot / 2) * cardHeight + (cardHeight - side + 32 * scale) / 2;
    doc.setFont('helvetica', 'bold').setFontSize(18 * scale);
    doc.text('Mathe-Bingo', x, y - 27 * scale);
    doc.setFontSize(13 * scale);
    doc.text(`${grid} × ${grid}`, x + side, y - 27 * scale, { align: 'right' });
    doc.setFont('helvetica', 'normal').setFontSize(10.5 * scale);
    doc.text([`Wähle ${grid * grid} verschiedene Zahlen von der Tafel.`, 'Verteile sie beliebig auf die Felder.'],
      x, y - 15 * scale, { lineHeightFactor: 1.45 });

    doc.setLineWidth(0.55).rect(x, y, side, side);
    doc.setLineWidth(0.3);
    for (let i = 1; i < grid; i++) {
      const offset = side * i / grid;
      doc.line(x + offset, y, x + offset, y + side);
      doc.line(x, y + offset, x + side, y + offset);
    }
  }
  return { doc, filename: `mathe-bingo_leerkarten_${grid}x${grid}_${count}-karten.pdf` };
}

export function exportBlankBingoPdf(settings) {
  const { doc, filename } = createBlankBingoPdf(settings);
  doc.save(filename);
}
