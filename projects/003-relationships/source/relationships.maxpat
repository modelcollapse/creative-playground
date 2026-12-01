{
  "patcher": {
    "fileversion": 1,
    "appversion": {
      "major": 9,
      "minor": 2,
      "revision": 1,
      "architecture": "x64",
      "modernui": 1
    },
    "classnamespace": "box",
    "rect": [
      90,
      90,
      860,
      420
    ],
    "boxes": [
      {
        "box": {
          "id": "relationships-rnbo",
          "maxclass": "newobj",
          "text": "rnbo~ @dumpoutlet 1",
          "patcher": {
            "fileversion": 1,
            "appversion": {
              "major": 9,
              "minor": 2,
              "revision": 1,
              "architecture": "x64",
              "modernui": 1
            },
            "classnamespace": "rnbo",
            "rect": [
              100,
              100,
              1400,
              850
            ],
            "default_fontname": "Arial",
            "title": "relationships",
            "boxes": [
              {
                "box": {
                  "id": "frequency",
                  "maxclass": "newobj",
                  "text": "param frequency @min 50 @max 1000 @value 220",
                  "patching_rect": [
                    40,
                    35,
                    320,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "denominator",
                  "maxclass": "newobj",
                  "text": "param denominator @min 1 @max 8 @value 2",
                  "patching_rect": [
                    390,
                    35,
                    310,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "numerator",
                  "maxclass": "newobj",
                  "text": "param numerator @min 1 @max 8 @value 3",
                  "patching_rect": [
                    740,
                    35,
                    300,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "phase",
                  "maxclass": "newobj",
                  "text": "param phase @min 0 @max 1 @value 0.25",
                  "patching_rect": [
                    740,
                    235,
                    290,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "detune",
                  "maxclass": "newobj",
                  "text": "param detune @min 0 @max 10 @value 0",
                  "patching_rect": [
                    1070,
                    35,
                    290,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "gain",
                  "maxclass": "newobj",
                  "text": "param gain @min 0 @max 0.2 @value 0.05",
                  "patching_rect": [
                    1070,
                    440,
                    290,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "fundamental-frequency",
                  "maxclass": "newobj",
                  "text": "/~",
                  "patching_rect": [
                    40,
                    110,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "fundamental",
                  "maxclass": "newobj",
                  "text": "phasor~",
                  "patching_rect": [
                    40,
                    170,
                    70,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "phase-a",
                  "maxclass": "newobj",
                  "text": "*~",
                  "patching_rect": [
                    40,
                    240,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "wrap-a",
                  "maxclass": "newobj",
                  "text": "wrap~ 0 1",
                  "patching_rect": [
                    40,
                    300,
                    90,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "osc-a",
                  "maxclass": "newobj",
                  "text": "cycle~ @index phase",
                  "patching_rect": [
                    40,
                    360,
                    145,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "phase-b",
                  "maxclass": "newobj",
                  "text": "*~",
                  "patching_rect": [
                    390,
                    240,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "phase-offset",
                  "maxclass": "newobj",
                  "text": "+~",
                  "patching_rect": [
                    390,
                    300,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "phase-detune",
                  "maxclass": "newobj",
                  "text": "+~",
                  "patching_rect": [
                    390,
                    360,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "wrap-b",
                  "maxclass": "newobj",
                  "text": "wrap~ 0 1",
                  "patching_rect": [
                    390,
                    420,
                    90,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "osc-b",
                  "maxclass": "newobj",
                  "text": "cycle~ @index phase",
                  "patching_rect": [
                    390,
                    480,
                    145,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 2
                }
              },
              {
                "box": {
                  "id": "detune-phase",
                  "maxclass": "newobj",
                  "text": "phasor~",
                  "patching_rect": [
                    1070,
                    110,
                    70,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "detune-on",
                  "maxclass": "newobj",
                  "text": ">~ 0",
                  "patching_rect": [
                    1220,
                    110,
                    55,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "detune-mask",
                  "maxclass": "newobj",
                  "text": "*~",
                  "patching_rect": [
                    1070,
                    180,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "sum",
                  "maxclass": "newobj",
                  "text": "+~",
                  "patching_rect": [
                    40,
                    545,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "half",
                  "maxclass": "newobj",
                  "text": "*~ 0.5",
                  "patching_rect": [
                    40,
                    605,
                    65,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "gain-ramp-list",
                  "maxclass": "newobj",
                  "text": "pack 0. 15.",
                  "patching_rect": [
                    1070,
                    500,
                    100,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "gain-ramp",
                  "maxclass": "newobj",
                  "text": "line~",
                  "patching_rect": [
                    1070,
                    560,
                    60,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "mixed",
                  "maxclass": "newobj",
                  "text": "*~",
                  "patching_rect": [
                    40,
                    665,
                    45,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "left",
                  "maxclass": "newobj",
                  "text": "out~ 1",
                  "patching_rect": [
                    40,
                    745,
                    70,
                    23
                  ],
                  "numinlets": 1,
                  "numoutlets": 0
                }
              },
              {
                "box": {
                  "id": "right",
                  "maxclass": "newobj",
                  "text": "out~ 2",
                  "patching_rect": [
                    150,
                    745,
                    70,
                    23
                  ],
                  "numinlets": 1,
                  "numoutlets": 0
                }
              },
              {
                "box": {
                  "id": "analysis-a",
                  "maxclass": "newobj",
                  "text": "out~ 3",
                  "patching_rect": [
                    390,
                    745,
                    70,
                    23
                  ],
                  "numinlets": 1,
                  "numoutlets": 0
                }
              },
              {
                "box": {
                  "id": "analysis-b",
                  "maxclass": "newobj",
                  "text": "out~ 4",
                  "patching_rect": [
                    530,
                    745,
                    70,
                    23
                  ],
                  "numinlets": 1,
                  "numoutlets": 0
                }
              },
              {
                "box": {
                  "id": "reference",
                  "maxclass": "newobj",
                  "text": "out~ 5",
                  "patching_rect": [
                    740,
                    745,
                    70,
                    23
                  ],
                  "numinlets": 1,
                  "numoutlets": 0
                }
              },
              {
                "box": {
                  "id": "phase-ramp-list",
                  "maxclass": "newobj",
                  "text": "pack 0. 15.",
                  "patching_rect": [
                    740,
                    295,
                    100,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              },
              {
                "box": {
                  "id": "phase-ramp",
                  "maxclass": "newobj",
                  "text": "line~",
                  "patching_rect": [
                    740,
                    355,
                    60,
                    23
                  ],
                  "numinlets": 2,
                  "numoutlets": 1
                }
              }
            ],
            "lines": [
              {
                "patchline": {
                  "source": [
                    "frequency",
                    0
                  ],
                  "destination": [
                    "fundamental-frequency",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "denominator",
                    0
                  ],
                  "destination": [
                    "fundamental-frequency",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "fundamental-frequency",
                    0
                  ],
                  "destination": [
                    "fundamental",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "fundamental",
                    0
                  ],
                  "destination": [
                    "phase-a",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "denominator",
                    0
                  ],
                  "destination": [
                    "phase-a",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-a",
                    0
                  ],
                  "destination": [
                    "wrap-a",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "wrap-a",
                    0
                  ],
                  "destination": [
                    "osc-a",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "fundamental",
                    0
                  ],
                  "destination": [
                    "phase-b",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "numerator",
                    0
                  ],
                  "destination": [
                    "phase-b",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-b",
                    0
                  ],
                  "destination": [
                    "phase-offset",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-offset",
                    0
                  ],
                  "destination": [
                    "phase-detune",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-detune",
                    0
                  ],
                  "destination": [
                    "wrap-b",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "wrap-b",
                    0
                  ],
                  "destination": [
                    "osc-b",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "detune",
                    0
                  ],
                  "destination": [
                    "detune-phase",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "detune",
                    0
                  ],
                  "destination": [
                    "detune-on",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "detune-phase",
                    0
                  ],
                  "destination": [
                    "detune-mask",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "detune-on",
                    0
                  ],
                  "destination": [
                    "detune-mask",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "detune-mask",
                    0
                  ],
                  "destination": [
                    "phase-detune",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "osc-a",
                    0
                  ],
                  "destination": [
                    "sum",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "osc-b",
                    0
                  ],
                  "destination": [
                    "sum",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "sum",
                    0
                  ],
                  "destination": [
                    "half",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "half",
                    0
                  ],
                  "destination": [
                    "mixed",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "gain",
                    0
                  ],
                  "destination": [
                    "gain-ramp-list",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "gain-ramp-list",
                    0
                  ],
                  "destination": [
                    "gain-ramp",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "gain-ramp",
                    0
                  ],
                  "destination": [
                    "mixed",
                    1
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "mixed",
                    0
                  ],
                  "destination": [
                    "left",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "mixed",
                    0
                  ],
                  "destination": [
                    "right",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "osc-a",
                    0
                  ],
                  "destination": [
                    "analysis-a",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "osc-b",
                    0
                  ],
                  "destination": [
                    "analysis-b",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "fundamental",
                    0
                  ],
                  "destination": [
                    "reference",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase",
                    0
                  ],
                  "destination": [
                    "phase-ramp-list",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-ramp-list",
                    0
                  ],
                  "destination": [
                    "phase-ramp",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "phase-ramp",
                    0
                  ],
                  "destination": [
                    "phase-offset",
                    1
                  ]
                }
              }
            ]
          },
          "numinlets": 1,
          "numoutlets": 6,
          "outlettype": [
            "signal",
            "signal",
            "signal",
            "signal",
            "signal",
            "list"
          ],
          "patching_rect": [
            60,
            200,
            180,
            23
          ]
        }
      },
      {
        "box": {
          "id": "config",
          "maxclass": "newobj",
          "text": "dict playground_relationships_web @embed 1",
          "data": {
            "output_path": "/Users/bryanabdul/Documents/ChatGPT/Creative Playground/projects/003-relationships",
            "file_name": "patch.export.json",
            "copy_dependencies": false,
            "classname": "relationships",
            "debug": false,
            "language": 0,
            "polyphony": "linked",
            "exposevoiceparams": false,
            "uimessages": false,
            "openexportdirectory": false,
            "postexportcommand": ""
          },
          "saved_object_attributes": {
            "embed": 1
          },
          "patching_rect": [
            440,
            45,
            310,
            23
          ],
          "numinlets": 2,
          "numoutlets": 4
        }
      },
      {
        "box": {
          "id": "export",
          "maxclass": "message",
          "text": "export web-export json-web-export playground_relationships_web",
          "patching_rect": [
            60,
            135,
            455,
            23
          ],
          "numinlets": 2,
          "numoutlets": 1
        }
      },
      {
        "box": {
          "id": "output-note",
          "maxclass": "comment",
          "text": "Outputs 1\u20132: audible stereo mix. Outputs 3\u20134: raw A/B drawing signals. Output 5: shared fundamental phase. Route only outputs 1\u20132 to speakers.",
          "patching_rect": [
            60,
            325,
            730,
            55
          ],
          "numinlets": 1,
          "numoutlets": 0
        }
      }
    ],
    "lines": [
      {
        "patchline": {
          "source": [
            "export",
            0
          ],
          "destination": [
            "relationships-rnbo",
            0
          ]
        }
      }
    ],
    "autosave": 0
  }
}